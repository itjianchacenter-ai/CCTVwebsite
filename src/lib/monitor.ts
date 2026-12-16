import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { listCameras, listSiteInfos, recordingPath, type Camera } from "./cameras";
import { EVENT_SEVERITY, sampleEvents, type CctvEvent, type EventType } from "./events";
import { notifyTick, openAlerts } from "./notify";
import type { AlertsResponse } from "./notify-shared";
import { formatDuration, type CameraState, type SiteState, type SiteStatus, type StatusSnapshot } from "./status-shared";
import { dataDir } from "./users";

/**
 * ตัวเฝ้าสถานะ VPN/กล้องรายสาขา
 *
 * แหล่งข้อมูล: หน้า metrics ของ MediaMTX บนเครื่องบันทึก (GATEWAY_METRICS_URL) ซึ่งบอกว่า path ไหนมีภาพเข้ามา
 * กล้องที่ตั้งให้บันทึกจะถูกดึงภาพตลอดเวลา → ถ้า path นั้นไม่มีภาพ = กล้องตัวนั้นติดต่อไม่ได้
 * ถ้าไม่มีภาพเลยทั้งสาขา = VPN/เน็ตของสาขาหลุด (หรือไฟดับ)
 *
 * เริ่มทำงานจาก src/instrumentation.ts ตอน server เปิด: ตรวจทุก POLL_MS, จำสถานะ + ประวัติเหตุการณ์ไว้ใน CCTV_DATA_DIR
 * state อยู่ใน globalThis เพราะ Next แยก bundle ของ instrumentation กับ route ออกจากกัน (แต่อยู่ process เดียวกัน)
 */

/** ตรวจทุกกี่วินาที (ค่าเริ่มต้น 30; ปรับได้ด้วย STATUS_POLL_SECONDS) */
const POLL_MS = Math.max(5, Number(process.env.STATUS_POLL_SECONDS) || 30) * 1000;
/** ต้องเห็นสถานะใหม่ติดกันกี่รอบจึงถือว่าเปลี่ยนจริง (กันสัญญาณกระตุกชั่วครู่) */
const CONFIRM_POLLS = 2;
/**
 * กล้องออฟไลน์ต้องค้างอยู่อีกกี่รอบ (โดยที่สาขายังไม่หลุดทั้งสาขา) จึงแจ้งเป็นเหตุการณ์ของกล้อง
 * เพราะตอนสาขาหลุด กล้องแต่ละตัวอาจหลุดไม่พร้อมกันเป๊ะ → รอให้รู้ก่อนว่าเป็นทั้งสาขาหรือเฉพาะกล้อง
 */
const ANNOUNCE_POLLS = 2;
const MAX_EVENTS = 5000;

type Tracked<S> = { state: S; since: string | null; pending?: { state: S; count: number } };
/** announced = แจ้งเหตุการณ์ "กล้องออฟไลน์" ของรอบนี้ไปแล้ว (จะแจ้ง "กลับมา" เฉพาะกล้องที่เคยแจ้งว่าหลุด) */
type TrackedCamera = Tracked<CameraState> & { announced?: boolean; offlineSince?: string | null; offlinePolls?: number };

type Store = {
  timer?: ReturnType<typeof setInterval>;
  loaded: boolean;
  cameras: Map<string, TrackedCamera>;
  sites: Map<string, Tracked<SiteState>>;
  gateway: Tracked<"up" | "down"> | null;
  events: CctvEvent[];
  seq: number;
  snapshot: StatusSnapshot | null;
  snapshotAt: number;
  polling: Promise<StatusSnapshot> | null;
};

const globalStore = globalThis as { __cctvMonitor?: Store };
const store: Store = (globalStore.__cctvMonitor ??= {
  loaded: false,
  cameras: new Map(),
  sites: new Map(),
  gateway: null,
  events: [],
  seq: 0,
  snapshot: null,
  snapshotAt: 0,
  polling: null,
});

function mode(): "mock" | "live" {
  return process.env.CCTV_MODE === "live" ? "live" : "mock";
}

function metricsUrl(): string | null {
  return process.env.GATEWAY_METRICS_URL?.trim().replace(/\/+$/, "") || null;
}

/* ---------- เก็บลงไฟล์ ---------- */

const statusFile = () => join(dataDir(), "status.json");
const eventsFile = () => join(dataDir(), "events.json");

function writeJson(file: string, data: unknown): void {
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(data), { mode: 0o600 });
  renameSync(tmp, file);
}

function readJson<T>(file: string): T | null {
  try {
    return JSON.parse(readFileSync(file, "utf8")) as T;
  } catch {
    return null; // ยังไม่มีไฟล์ หรือไฟล์เสีย → เริ่มเก็บใหม่ (เป็นแค่ประวัติ ไม่กระทบการใช้งาน)
  }
}

type SavedStatus = {
  cameras: Record<string, { state: CameraState; since: string | null; announced?: boolean; offlineSince?: string | null }>;
  sites: Record<string, { state: SiteState; since: string | null }>;
  gateway: { state: "up" | "down"; since: string | null } | null;
};

function load(): void {
  if (store.loaded) return;
  store.loaded = true;
  const saved = readJson<SavedStatus>(statusFile());
  if (saved) {
    for (const [id, v] of Object.entries(saved.cameras ?? {})) {
      store.cameras.set(id, { state: v.state, since: v.since, announced: v.announced, offlineSince: v.offlineSince });
    }
    for (const [code, v] of Object.entries(saved.sites ?? {})) store.sites.set(code, { state: v.state, since: v.since });
    store.gateway = saved.gateway ? { ...saved.gateway } : null;
  }
  store.events = readJson<CctvEvent[]>(eventsFile()) ?? [];
}

function save(eventsChanged: boolean): void {
  const strip = <S,>(m: Map<string, Tracked<S>>) => Object.fromEntries([...m].map(([k, v]) => [k, { state: v.state, since: v.since }]));
  const cameras = Object.fromEntries(
    [...store.cameras].map(([k, v]) => [k, { state: v.state, since: v.since, ...(v.announced ? { announced: true, offlineSince: v.offlineSince } : {}) }]),
  );
  try {
    writeJson(statusFile(), {
      cameras,
      sites: strip(store.sites),
      gateway: store.gateway && { state: store.gateway.state, since: store.gateway.since },
    } satisfies SavedStatus);
    if (eventsChanged) writeJson(eventsFile(), store.events);
  } catch (err) {
    console.error("[monitor] บันทึกสถานะลงไฟล์ไม่ได้:", err);
  }
}

/* ---------- ตรวจ ---------- */

/** อัปเดตสถานะแบบต้องยืนยัน CONFIRM_POLLS รอบ; คืนสถานะเดิมถ้ามีการเปลี่ยนจริง */
function track<S>(map: Map<string, Tracked<S>>, key: string, observed: S, now: string): { changedFrom: S; since: string | null } | null {
  const entry = map.get(key);
  if (!entry) {
    map.set(key, { state: observed, since: now }); // เห็นครั้งแรก: ใช้เป็นค่าตั้งต้น ไม่ถือเป็นเหตุการณ์
    return null;
  }
  if (entry.state === observed) {
    entry.pending = undefined;
    return null;
  }
  const count = entry.pending?.state === observed ? entry.pending.count + 1 : 1;
  if (count < CONFIRM_POLLS) {
    entry.pending = { state: observed, count };
    return null;
  }
  const previous = { changedFrom: entry.state, since: entry.since };
  entry.state = observed;
  entry.since = now;
  entry.pending = undefined;
  return previous;
}

/** เหตุการณ์ที่เกิดในรอบตรวจปัจจุบัน (ส่งต่อให้ตัวแจ้งเตือนตอนจบรอบ) */
let fresh: CctvEvent[] = [];

function addEvent(type: EventType, message: string, at: string, extra: Partial<CctvEvent> = {}): void {
  store.seq += 1;
  const event: CctvEvent = { id: `${Date.parse(at)}-${store.seq}`, type, severity: EVENT_SEVERITY[type], message, at, ...extra };
  store.events.push(event);
  fresh.push(event);
  if (store.events.length > MAX_EVENTS) store.events.splice(0, store.events.length - MAX_EVENTS);
}

/** path ที่มีภาพเข้ามาอยู่ จากหน้า metrics ของ MediaMTX; null = ติดต่อเครื่องบันทึกไม่ได้ */
async function fetchPathStates(url: string): Promise<Map<string, boolean> | null> {
  try {
    const res = await fetch(`${url}/metrics`, { cache: "no-store", signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const states = new Map<string, boolean>();
    for (const m of (await res.text()).matchAll(/^paths\{name="([^"]+)",state="(\w+)"\} 1$/gm)) {
      states.set(m[1], m[2] === "ready");
    }
    return states;
  } catch {
    return null;
  }
}

function observe(camera: Camera, paths: Map<string, boolean>): CameraState {
  const recorded = recordingPath(camera);
  // กล้องที่บันทึก: path นั้นถูกดึงตลอด → ไม่มีภาพ = ออฟไลน์
  if (camera.recording && paths.has(recorded)) return paths.get(recorded) ? "online" : "offline";
  // กล้องที่ไม่ได้บันทึกจะดึงภาพเฉพาะตอนมีคนดู → บอกได้แค่ตอนที่มีภาพอยู่
  const anyReady = paths.get(camera.streamPath) || (camera.subStreamPath ? paths.get(camera.subStreamPath) : false);
  return anyReady ? "online" : "unknown";
}

function buildSnapshot(args: { configured: boolean; gatewayOk: boolean; now: string }): StatusSnapshot {
  const byCode = new Map<string, Camera[]>();
  for (const c of listCameras()) byCode.set(c.siteCode, [...(byCode.get(c.siteCode) ?? []), c]);

  const sites: SiteStatus[] = listSiteInfos().map((site) => {
    const cams = (byCode.get(site.code) ?? []).map((c) => {
      const t = store.cameras.get(c.id);
      return { id: c.id, name: c.name, state: t?.state ?? ("unknown" as CameraState), since: t?.since ?? null };
    });
    const tracked = store.sites.get(site.code);
    const known = cams.filter((c) => c.state !== "unknown");
    return {
      ...site,
      state: tracked?.state ?? "unknown",
      since: tracked?.since ?? null,
      total: known.length,
      online: known.filter((c) => c.state === "online").length,
      cameras: cams,
    };
  });
  return { mode: "live", configured: args.configured, gatewayOk: args.gatewayOk, checkedAt: args.now, sites, totals: totalsOf(sites) };
}

function totalsOf(sites: SiteStatus[]): StatusSnapshot["totals"] {
  const count = (s: SiteState) => sites.filter((x) => x.state === s).length;
  const cams = sites.flatMap((s) => s.cameras);
  return {
    sites: sites.length,
    ok: count("ok"),
    partial: count("partial"),
    down: count("down"),
    unknown: count("unknown"),
    cameras: cams.length,
    online: cams.filter((c) => c.state === "online").length,
    offline: cams.filter((c) => c.state === "offline").length,
  };
}

async function pollLive(): Promise<StatusSnapshot> {
  load();
  const now = new Date().toISOString();
  const url = metricsUrl();
  if (!url) return buildSnapshot({ configured: false, gatewayOk: false, now });

  const paths = await fetchPathStates(url);
  const seqBefore = store.seq;
  fresh = [];

  // เครื่องบันทึก (เส้นทาง เว็บ → MediaMTX)
  if (!store.gateway) store.gateway = { state: paths ? "up" : "down", since: now };
  const gw = new Map([["gateway", store.gateway]]);
  const gwChange = track(gw, "gateway", paths ? "up" : "down", now);
  store.gateway = gw.get("gateway")!;
  if (gwChange) {
    if (paths) addEvent("gateway_up", `เว็บกลับมาติดต่อเครื่องบันทึกได้แล้ว${downtime(gwChange.since, now)}`, now);
    else addEvent("gateway_down", "เว็บติดต่อเครื่องบันทึกไม่ได้ (เครื่องบันทึกปิด หรืออุโมงค์ไปสำนักงานใหญ่หลุด)", now);
  }
  // ติดต่อเครื่องบันทึกไม่ได้ → ไม่รู้สถานะกล้อง คงค่าล่าสุดไว้
  if (!paths) {
    save(store.seq !== seqBefore);
    notifyTick(fresh, { now, gatewayOk: false });
    return buildSnapshot({ configured: true, gatewayOk: false, now });
  }

  const cameras = listCameras();
  for (const c of cameras) track(store.cameras, c.id, observe(c, paths), now);

  for (const site of listSiteInfos()) {
    const cams = cameras.filter((c) => c.siteCode === site.code);
    const known = cams.filter((c) => store.cameras.get(c.id)?.state !== "unknown" && store.cameras.has(c.id));
    const online = known.filter((c) => store.cameras.get(c.id)?.state === "online").length;
    const state: SiteState = known.length === 0 ? "unknown" : online === known.length ? "ok" : online === 0 ? "down" : "partial";

    const ref = { siteCode: site.code, siteName: site.name };
    const previous = store.sites.get(site.code);
    if (!previous) {
      store.sites.set(site.code, { state, since: now });
    } else if (previous.state !== state) {
      store.sites.set(site.code, { state, since: now });
      if (state === "down") {
        addEvent("site_down", `${site.name} ติดต่อไม่ได้ทั้งสาขา (กล้อง ${known.length} ตัว): VPN/เน็ตของสาขาหลุด หรือไฟดับ`, now, ref);
      } else if (previous.state === "down") {
        addEvent("site_up", `${site.name} กลับมาเชื่อมต่อแล้ว${downtime(previous.since, now)} (กล้องมีสัญญาณ ${online}/${known.length} ตัว)`, now, ref);
      }
    }

    // เหตุการณ์รายกล้อง: เฉพาะกล้องที่หลุดในขณะที่สาขายังต่ออยู่ (ถ้าหลุดทั้งสาขา ใช้เหตุการณ์ของสาขาแทน)
    for (const c of cams) {
      const t = store.cameras.get(c.id);
      if (!t) continue;
      const cam = { ...ref, cameraId: c.id, cameraName: c.name };
      if (t.state !== "offline") {
        if (t.announced && t.state === "online") {
          addEvent("online", `${c.name} (${site.name}) กลับมามีสัญญาณแล้ว${downtime(t.offlineSince ?? null, now)}`, now, cam);
        }
        if (t.state === "online") t.announced = false;
        t.offlinePolls = 0;
      } else if (state === "down") {
        t.offlinePolls = 0;
      } else if (!t.announced) {
        t.offlinePolls = (t.offlinePolls ?? 0) + 1;
        if (t.offlinePolls >= ANNOUNCE_POLLS) {
          addEvent("offline", `${c.name} (${site.name}) ไม่มีสัญญาณ`, now, cam);
          t.announced = true;
          t.offlineSince = t.since;
        }
      }
    }
  }

  save(store.seq !== seqBefore);
  notifyTick(fresh, { now, gatewayOk: true });
  return buildSnapshot({ configured: true, gatewayOk: true, now });
}

function downtime(since: string | null, now: string): string {
  return since ? ` หลังหลุดไป ${formatDuration(Date.parse(now) - Date.parse(since))}` : "";
}

/* ---------- โหมดจำลอง ---------- */

/** สาขา/กล้องที่สมมติว่ามีปัญหา เพื่อให้เห็นหน้าตาของหน้าสถานะ (ลำดับสาขา → ลำดับกล้องที่หลุด, [] = ทั้งสาขา) */
const MOCK_PROBLEMS: Record<number, { cameras: number[]; minutesAgo: number }> = {
  4: { cameras: [2], minutesAgo: 42 },
  16: { cameras: [], minutesAgo: 190 },
  41: { cameras: [0, 5], minutesAgo: 1560 },
};

function mockSnapshot(): StatusSnapshot {
  const now = Date.now();
  const byCode = new Map<string, Camera[]>();
  for (const c of listCameras()) byCode.set(c.siteCode, [...(byCode.get(c.siteCode) ?? []), c]);

  const sites: SiteStatus[] = listSiteInfos().map((site, index) => {
    const problem = MOCK_PROBLEMS[index];
    const since = problem ? new Date(now - problem.minutesAgo * 60_000).toISOString() : null;
    const cams = (byCode.get(site.code) ?? []).map((c, i) => {
      const off = problem && (problem.cameras.length === 0 || problem.cameras.includes(i));
      return { id: c.id, name: c.name, state: (off ? "offline" : "online") as CameraState, since: off ? since : null };
    });
    const online = cams.filter((c) => c.state === "online").length;
    const state: SiteState = cams.length === 0 ? "unknown" : online === cams.length ? "ok" : online === 0 ? "down" : "partial";
    return { ...site, state, since: state === "ok" ? null : since, total: cams.length, online, cameras: cams };
  });
  return { mode: "mock", configured: false, gatewayOk: true, checkedAt: new Date(now).toISOString(), sites, totals: totalsOf(sites) };
}

/* ---------- ใช้งาน ---------- */

/** สถานะล่าสุดของทุกสาขา (โหมด live: ใช้ผลของรอบตรวจล่าสุด ถ้าเก่าเกินไปจะตรวจใหม่) */
export async function getStatus(): Promise<StatusSnapshot> {
  if (mode() === "mock") return mockSnapshot();
  if (store.snapshot && Date.now() - store.snapshotAt < POLL_MS * 1.5) return store.snapshot;
  return poll();
}

function poll(): Promise<StatusSnapshot> {
  store.polling ??= pollLive()
    .then((snapshot) => {
      store.snapshot = snapshot;
      store.snapshotAt = Date.now();
      return snapshot;
    })
    .finally(() => {
      store.polling = null;
    });
  return store.polling;
}

/** รายการที่หลุดอยู่ตอนนี้ สำหรับการ์ดแจ้งเตือนบนหน้าเว็บ (โหมด mock: สาขาตัวอย่างที่สมมติว่าหลุด) */
export function getAlerts(): AlertsResponse {
  const open = openAlerts();
  if (mode() !== "mock") return { ...open, sample: false };
  const alerts = open.enabled
    ? mockSnapshot()
        .sites.filter((s) => s.state === "down" && s.since)
        .map((s) => ({ key: `site:${s.code}`, kind: "site" as const, name: s.name, siteCode: s.code, since: s.since! }))
    : [];
  return { ...open, sample: true, alerts };
}

/** เริ่มตรวจเป็นรอบๆ (เรียกครั้งเดียวตอน server เปิด) */
export function startMonitor(): void {
  if (store.timer || mode() !== "live") return;
  const tick = () => {
    poll().catch((err) => console.error("[monitor] ตรวจสถานะไม่สำเร็จ:", err));
  };
  store.timer = setInterval(tick, POLL_MS);
  store.timer.unref();
  setTimeout(tick, 3000).unref();
  console.log(`[monitor] เฝ้าสถานะสาขาทุก ${POLL_MS / 1000} วินาที${metricsUrl() ? "" : " (ยังไม่ได้ตั้ง GATEWAY_METRICS_URL)"}`);
}

/** เหตุการณ์ล่าสุดก่อน (โหมด mock ใช้ข้อมูลตัวอย่าง) */
export function listEvents(
  opts: { cameraId?: string; siteCode?: string; type?: EventType; limit?: number; withinMs?: number } = {},
): CctvEvent[] {
  let events: CctvEvent[];
  if (mode() === "mock") {
    events = sampleEvents(listCameras());
  } else {
    load();
    events = [...store.events].reverse();
  }
  const after = opts.withinMs ? Date.now() - opts.withinMs : 0;
  const filtered = events.filter(
    (e) =>
      Date.parse(e.at) >= after &&
      (!opts.type || e.type === opts.type) &&
      (!opts.siteCode || e.siteCode === opts.siteCode) &&
      // เหตุการณ์ของกล้อง รวมเหตุการณ์ทั้งสาขาของกล้องนั้นด้วย
      (!opts.cameraId || e.cameraId === opts.cameraId || (!e.cameraId && e.siteCode !== undefined && e.siteCode === siteOf(opts.cameraId))),
  );
  return opts.limit ? filtered.slice(0, opts.limit) : filtered;
}

function siteOf(cameraId: string): string | undefined {
  return listCameras().find((c) => c.id === cameraId)?.siteCode;
}
