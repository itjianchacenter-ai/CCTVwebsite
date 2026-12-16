import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { CctvEvent } from "./events";
import {
  CHANNELS,
  CHANNEL_LABELS,
  DEFAULT_DELAY_MINUTES,
  MAX_DELAY_MINUTES,
  type Channel,
  type LastSend,
  type NotifyView,
  type TelegramChat,
  type WebAlert,
} from "./notify-shared";
import { formatDuration } from "./status-shared";
import { UserError, dataDir } from "./users";

/**
 * แจ้งเตือนเมื่อสาขา/กล้อง/เครื่องบันทึกหลุด: บนหน้าเว็บเอง (ค่าเริ่มต้น) และเลือกส่งทาง Telegram / LINE เพิ่มได้
 *
 * ตัวเฝ้าสถานะ (monitor.ts) ส่งเหตุการณ์ใหม่ของแต่ละรอบตรวจเข้ามาที่ notifyTick()
 * - หลุด: จดไว้ก่อน แล้วแจ้งเมื่อหลุดนานเกิน delayMinutes (สัญญาณ 4G กระตุกสั้นๆ จะไม่ถูกแจ้ง)
 * - กลับมา: แจ้งเฉพาะรายการที่เคยแจ้งว่าหลุดไปแล้ว
 * - หลายสาขาหลุดพร้อมกัน รวมเป็นข้อความเดียว
 * - หน้าเว็บถามรายการที่หลุดอยู่ผ่าน /api/alerts (openAlerts) แล้วขึ้นการ์ดแจ้งเตือน + เสียงเอง
 *
 * ค่าที่ตั้ง (รวม token) เก็บใน {CCTV_DATA_DIR}/notify.json ตั้งจากหน้า "ตั้งค่า" ของเว็บ
 * state อยู่ใน globalThis เพราะ Next แยก bundle ของ instrumentation กับ route ออกจากกัน (แต่อยู่ process เดียวกัน)
 */

type StoredConfig = {
  web: boolean;
  delayMinutes: number;
  recovery: boolean;
  cameras: boolean;
  telegram: { enabled: boolean; token: string; chatId: string };
  /** to ว่าง = ส่งถึงทุกคนที่เพิ่มบอทเป็นเพื่อน (broadcast) */
  line: { enabled: boolean; token: string; to: string };
};

const DEFAULT_CONFIG: StoredConfig = {
  web: true,
  delayMinutes: DEFAULT_DELAY_MINUTES,
  recovery: true,
  cameras: false,
  telegram: { enabled: false, token: "", chatId: "" },
  line: { enabled: false, token: "", to: "" },
};

type Incident = {
  key: string;
  kind: "site" | "camera" | "gateway";
  name: string;
  siteCode?: string;
  since: string;
  /** พ้นเวลารอแล้ว = ถือว่าหลุดจริง (หน้าเว็บเริ่มแสดงการ์ดแจ้งเตือน) */
  handled: boolean;
  /** ส่งข้อความว่าหลุดไปแล้ว → ตอนกลับมาจะส่งข้อความด้วย */
  notified: boolean;
};

type Outgoing = { channel: Channel; text: string; attempts: number };

type State = {
  loaded: boolean;
  incidents: Map<string, Incident>;
  queue: Outgoing[];
  last: Partial<Record<Channel, LastSend>>;
  chain: Promise<void>;
};

const globalState = globalThis as { __cctvNotify?: State };
const state: State = (globalState.__cctvNotify ??= {
  loaded: false,
  incidents: new Map(),
  queue: [],
  last: {},
  chain: Promise.resolve(),
});

/** ส่งไม่ผ่านเพราะเครือข่าย/ปลายทางล่ม จะลองใหม่ในรอบตรวจถัดไป ได้ไม่เกินเท่านี้ */
const MAX_ATTEMPTS = 6;
/** ชื่อที่แสดงในข้อความเดียว ที่เหลือสรุปเป็นจำนวน */
const MAX_NAMES = 15;

/* ---------- ไฟล์ ---------- */

const configFile = () => join(dataDir(), "notify.json");
const stateFile = () => join(dataDir(), "notify-state.json");

function writeJson(file: string, data: unknown): void {
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(data, null, 2), { mode: 0o600 });
  renameSync(tmp, file);
}

function readJson<T>(file: string): T | null {
  try {
    return JSON.parse(readFileSync(file, "utf8")) as T;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") console.error(`[notify] อ่านไฟล์ ${file} ไม่ได้:`, err);
    return null;
  }
}

function readConfig(): StoredConfig {
  const saved = readJson<Partial<StoredConfig>>(configFile());
  if (!saved) return DEFAULT_CONFIG;
  return {
    ...DEFAULT_CONFIG,
    ...saved,
    telegram: { ...DEFAULT_CONFIG.telegram, ...saved.telegram },
    line: { ...DEFAULT_CONFIG.line, ...saved.line },
  };
}

function load(): void {
  if (state.loaded) return;
  state.loaded = true;
  const saved = readJson<{ incidents?: Incident[]; last?: State["last"] }>(stateFile());
  for (const inc of saved?.incidents ?? []) state.incidents.set(inc.key, inc);
  state.last = saved?.last ?? {};
}

function saveState(): void {
  try {
    writeJson(stateFile(), { incidents: [...state.incidents.values()], last: state.last });
  } catch (err) {
    console.error("[notify] บันทึกสถานะการแจ้งเตือนไม่ได้:", err);
  }
}

/* ---------- ส่งข้อความ ---------- */

const telegramApi = () => (process.env.TELEGRAM_API_URL || "https://api.telegram.org").replace(/\/+$/, "");
const lineApi = () => (process.env.LINE_API_URL || "https://api.line.me").replace(/\/+$/, "");

type SendResult = { ok: true } | { ok: false; error: string; retry: boolean };

/** เรียก API ปลายทาง; ข้อความ error ที่คืนไปจะไม่มี URL/token ปนอยู่ */
async function call(
  service: string,
  url: string,
  init: RequestInit,
): Promise<{ ok: true; body: unknown } | { ok: false; status: number; detail: string }> {
  let res: Response;
  try {
    res = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(10_000) });
  } catch {
    return { ok: false, status: 0, detail: `เชื่อมต่อ ${service} ไม่ได้ (ตรวจว่าเครื่องที่รันเว็บออกอินเทอร์เน็ตได้)` };
  }
  const body: unknown = await res.json().catch(() => null);
  if (res.ok) return { ok: true, body };
  const b = (body ?? {}) as { description?: unknown; message?: unknown };
  const detail = typeof b.description === "string" ? b.description : typeof b.message === "string" ? b.message : "";
  return { ok: false, status: res.status, detail: detail.slice(0, 200) };
}

function failure(service: string, r: { status: number; detail: string }, hints: Record<number, string>): SendResult {
  if (r.status === 0) return { ok: false, error: r.detail, retry: true };
  const hint = hints[r.status];
  const error = hint ?? `${service} ตอบกลับ ${r.status}${r.detail ? `: ${r.detail}` : ""}`;
  return { ok: false, error, retry: r.status >= 500 };
}

async function sendTelegram(c: StoredConfig["telegram"], text: string): Promise<SendResult> {
  const r = await call("Telegram", `${telegramApi()}/bot${c.token}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: c.chatId, text: text.slice(0, 4000) }),
  });
  if (r.ok) return { ok: true };
  return failure("Telegram", r, {
    400: `Telegram ไม่พบแชทนี้ ตรวจ Chat ID และต้องกด Start กับบอท (หรือเพิ่มบอทเข้ากลุ่ม) ก่อน${r.detail ? ` (${r.detail})` : ""}`,
    401: "Bot token ของ Telegram ไม่ถูกต้อง",
    403: "บอท Telegram ถูกบล็อกหรือถูกนำออกจากกลุ่ม",
    404: "Bot token ของ Telegram ไม่ถูกต้อง",
  });
}

async function sendLine(c: StoredConfig["line"], text: string): Promise<SendResult> {
  const messages = [{ type: "text", text: text.slice(0, 4900) }];
  const r = await call("LINE", `${lineApi()}/v2/bot/message/${c.to ? "push" : "broadcast"}`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${c.token}` },
    body: JSON.stringify(c.to ? { to: c.to, messages } : { messages }),
  });
  if (r.ok) return { ok: true };
  return failure("LINE", r, {
    400: `LINE ไม่รับข้อความ ตรวจช่อง "ส่งถึง" ว่าเป็น ID ที่ถูกต้อง${r.detail ? ` (${r.detail})` : ""}`,
    401: "Channel access token ของ LINE ไม่ถูกต้องหรือหมดอายุ",
    429: "โควตาข้อความ LINE ของเดือนนี้หมดแล้ว (หรือส่งถี่เกินไป)",
  });
}

function channelReady(config: StoredConfig, channel: Channel): boolean {
  if (channel === "telegram") return config.telegram.enabled && !!config.telegram.token && !!config.telegram.chatId;
  return config.line.enabled && !!config.line.token;
}

async function send(config: StoredConfig, channel: Channel, text: string): Promise<SendResult> {
  const result = channel === "telegram" ? await sendTelegram(config.telegram, text) : await sendLine(config.line, text);
  state.last[channel] = { at: new Date().toISOString(), ok: result.ok, ...(result.ok ? {} : { error: result.error }) };
  if (!result.ok) console.error(`[notify] ส่ง ${CHANNEL_LABELS[channel]} ไม่สำเร็จ: ${result.error}`);
  return result;
}

/* ---------- ข้อความ ---------- */

const clock = new Intl.DateTimeFormat("th-TH", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Bangkok" });
const timeOf = (iso: string) => `${clock.format(new Date(iso))} น.`;

function listLines(items: Incident[], describe: (i: Incident) => string): string[] {
  const lines = items.slice(0, MAX_NAMES).map((i) => `• ${i.name} ${describe(i)}`);
  if (items.length > MAX_NAMES) lines.push(`• และอีก ${items.length - MAX_NAMES} รายการ`);
  return lines;
}

function compose(down: Incident[], up: Incident[], now: string): string {
  const of = (list: Incident[], kind: Incident["kind"]) => list.filter((i) => i.kind === kind);
  const since = (i: Incident) => `ตั้งแต่ ${timeOf(i.since)}`;
  const lasted = (i: Incident) => `(หลุดไป ${formatDuration(Date.parse(now) - Date.parse(i.since))})`;
  const blocks: string[] = [];

  const gatewayDown = of(down, "gateway");
  if (gatewayDown.length) {
    blocks.push(
      `🔴 เว็บติดต่อเครื่องบันทึกไม่ได้ ${since(gatewayDown[0])}\nเครื่องบันทึกปิด หรืออุโมงค์ไปสำนักงานใหญ่หลุด ระหว่างนี้จะไม่ทราบสถานะสาขา`,
    );
  }
  const sitesDown = of(down, "site");
  if (sitesDown.length) {
    blocks.push(
      [`🔴 สาขาติดต่อไม่ได้ ${sitesDown.length} สาขา`, ...listLines(sitesDown, since), "VPN/เน็ตของสาขาหลุด หรือไฟดับ"].join("\n"),
    );
  }
  const camerasDown = of(down, "camera");
  if (camerasDown.length) {
    blocks.push([`🟠 กล้องไม่มีสัญญาณ ${camerasDown.length} ตัว`, ...listLines(camerasDown, since)].join("\n"));
  }

  if (of(up, "gateway").length) blocks.push(`🟢 เว็บกลับมาติดต่อเครื่องบันทึกได้แล้ว ${lasted(of(up, "gateway")[0])}`);
  const sitesUp = of(up, "site");
  if (sitesUp.length) blocks.push([`🟢 สาขากลับมาเชื่อมต่อแล้ว ${sitesUp.length} สาขา`, ...listLines(sitesUp, lasted)].join("\n"));
  const camerasUp = of(up, "camera");
  if (camerasUp.length) blocks.push([`🟢 กล้องกลับมามีสัญญาณ ${camerasUp.length} ตัว`, ...listLines(camerasUp, lasted)].join("\n"));

  return ["แจ้งเตือน CCTV", ...blocks].join("\n\n");
}

/* ---------- รอบตรวจ ---------- */

/** เรียกจากตัวเฝ้าสถานะทุกรอบตรวจ พร้อมเหตุการณ์ที่เพิ่งเกิดในรอบนั้น (ไม่รอผล ไม่ throw) */
export function notifyTick(events: CctvEvent[], ctx: { now: string; gatewayOk: boolean }): void {
  state.chain = state.chain.then(() => tick(events, ctx)).catch((err) => console.error("[notify] ทำงานผิดพลาด:", err));
}

async function tick(events: CctvEvent[], { now, gatewayOk }: { now: string; gatewayOk: boolean }): Promise<void> {
  load();
  const config = readConfig();
  const channels = CHANNELS.filter((c) => channelReady(config, c));
  let changed = false;

  const open = (key: string, incident: Omit<Incident, "key" | "handled" | "notified">) => {
    if (!state.incidents.has(key)) state.incidents.set(key, { key, ...incident, handled: false, notified: false });
    changed = true;
  };
  const recovered: Incident[] = [];
  const close = (key: string) => {
    const incident = state.incidents.get(key);
    if (!incident) return;
    state.incidents.delete(key);
    changed = true;
    if (incident.notified && config.recovery) recovered.push(incident);
  };

  for (const e of events) {
    if (e.type === "site_down") open(`site:${e.siteCode}`, { kind: "site", name: e.siteName ?? e.siteCode ?? "", siteCode: e.siteCode, since: e.at });
    else if (e.type === "site_up") close(`site:${e.siteCode}`);
    else if (e.type === "offline") {
      open(`camera:${e.cameraId}`, { kind: "camera", name: `${e.cameraName} (${e.siteName})`, siteCode: e.siteCode, since: e.at });
    } else if (e.type === "online") close(`camera:${e.cameraId}`);
    else if (e.type === "gateway_down") open("gateway", { kind: "gateway", name: "เครื่องบันทึก", since: e.at });
    else if (e.type === "gateway_up") close("gateway");
  }

  // รายการที่หลุดนานพ้นเวลารอแล้ว
  const due: Incident[] = [];
  const delayMs = config.delayMinutes * 60_000;
  for (const incident of state.incidents.values()) {
    if (incident.handled || Date.parse(now) - Date.parse(incident.since) < delayMs) continue;
    // ติดต่อเครื่องบันทึกไม่ได้ → สถานะสาขา/กล้องเป็นค่าเก่า ยังไม่ตัดสิน
    if (incident.kind !== "gateway" && !gatewayOk) continue;
    // กล้องของสาขาที่หลุดทั้งสาขา: ใช้ข้อความของสาขาแทน รอดูอีกทีเมื่อสาขากลับมา
    if (incident.kind === "camera" && state.incidents.has(`site:${incident.siteCode}`)) continue;
    incident.handled = true;
    incident.notified = channels.length > 0 && (incident.kind !== "camera" || config.cameras);
    changed = true;
    if (incident.notified) due.push(incident);
  }

  if (channels.length && (due.length || recovered.length)) {
    const text = compose(due, recovered, now);
    for (const channel of channels) state.queue.push({ channel, text, attempts: 0 });
  }

  if (state.queue.length) {
    changed = true;
    const pending = state.queue;
    state.queue = [];
    for (const item of pending) {
      if (!channelReady(config, item.channel)) continue; // ปิดช่องทางนี้ไปแล้วระหว่างรอส่ง
      const result = await send(config, item.channel, item.text);
      if (!result.ok && result.retry && item.attempts + 1 < MAX_ATTEMPTS) state.queue.push({ ...item, attempts: item.attempts + 1 });
    }
  }
  if (changed) saveState();
}

/* ---------- หน้าตั้งค่า ---------- */

export function getNotifyView(): NotifyView {
  load();
  const c = readConfig();
  return {
    web: c.web,
    delayMinutes: c.delayMinutes,
    recovery: c.recovery,
    cameras: c.cameras,
    telegram: { enabled: c.telegram.enabled, hasToken: !!c.telegram.token, chatId: c.telegram.chatId },
    line: { enabled: c.line.enabled, hasToken: !!c.line.token, to: c.line.to },
    last: { ...state.last },
    monitoring: process.env.CCTV_MODE === "live",
  };
}

export type NotifyInput = {
  web: boolean;
  delayMinutes: number;
  recovery: boolean;
  cameras: boolean;
  /** token ว่าง = ใช้ค่าที่บันทึกไว้เดิม */
  telegram: { enabled: boolean; token: string; chatId: string };
  line: { enabled: boolean; token: string; to: string };
};

export function saveNotifyConfig(input: NotifyInput): void {
  const current = readConfig();
  const telegram = {
    enabled: input.telegram.enabled,
    token: input.telegram.token.trim() || current.telegram.token,
    chatId: input.telegram.chatId.trim(),
  };
  const line = { enabled: input.line.enabled, token: input.line.token.trim() || current.line.token, to: input.line.to.trim() };

  if (!Number.isInteger(input.delayMinutes) || input.delayMinutes < 0 || input.delayMinutes > MAX_DELAY_MINUTES) {
    throw new UserError(`เวลารอก่อนแจ้งต้องเป็นจำนวนเต็ม 0–${MAX_DELAY_MINUTES} นาที`);
  }
  if (telegram.token && !/^\d+:[A-Za-z0-9_-]{20,}$/.test(telegram.token)) {
    throw new UserError("Bot token ของ Telegram ไม่ถูกรูปแบบ (ควรเป็น ตัวเลข:ตัวอักษร ที่ได้จาก @BotFather)");
  }
  if (telegram.chatId && !/^(-?\d+|@[A-Za-z0-9_]{4,})$/.test(telegram.chatId)) {
    throw new UserError("Chat ID ของ Telegram ต้องเป็นตัวเลข (กลุ่มจะขึ้นต้นด้วย -) หรือ @ชื่อช่อง");
  }
  if (line.token && !/^[A-Za-z0-9+/=_-]{40,1000}$/.test(line.token)) {
    throw new UserError("Channel access token ของ LINE ไม่ถูกรูปแบบ (คัดลอกมาให้ครบทั้งบรรทัด ไม่มีเว้นวรรค)");
  }
  if (line.to && !/^[UCR][0-9a-f]{32}$/.test(line.to)) {
    throw new UserError('ช่อง "ส่งถึง" ของ LINE ต้องเป็น ID ที่ขึ้นต้นด้วย U, C หรือ R ตามด้วยอักขระ 32 ตัว หรือเว้นว่าง');
  }
  if (telegram.enabled && !(telegram.token && telegram.chatId)) throw new UserError("Telegram ต้องใส่ทั้ง Bot token และ Chat ID");
  if (line.enabled && !line.token) throw new UserError("LINE ต้องใส่ Channel access token");

  writeJson(configFile(), {
    web: input.web,
    delayMinutes: input.delayMinutes,
    recovery: input.recovery,
    cameras: input.cameras,
    telegram,
    line,
  } satisfies StoredConfig);
}

/** รายการที่หลุดอยู่ตอนนี้และพ้นเวลารอแล้ว สำหรับการ์ดแจ้งเตือนบนหน้าเว็บ */
export function openAlerts(): { enabled: boolean; recovery: boolean; alerts: WebAlert[] } {
  load();
  const config = readConfig();
  const alerts = config.web
    ? [...state.incidents.values()]
        .filter((i) => i.handled && (i.kind !== "camera" || config.cameras))
        .map(({ key, kind, name, siteCode, since }) => ({ key, kind, name, siteCode, since }))
    : [];
  return { enabled: config.web, recovery: config.recovery, alerts };
}

/** ส่งข้อความทดสอบไปทุกช่องทางที่เปิดไว้ */
export async function sendTestNotification(sender: string): Promise<{ channel: Channel; ok: boolean; detail: string }[]> {
  load();
  const config = readConfig();
  const channels = CHANNELS.filter((c) => channelReady(config, c));
  if (!channels.length) throw new UserError("ข้อความทดสอบใช้กับ Telegram / LINE: ติ๊กเปิดช่องทางนั้นแล้วใส่ค่าให้ครบก่อน");

  const text = `✅ ทดสอบการแจ้งเตือนจากระบบ CCTV\nส่งโดย ${sender} เวลา ${timeOf(new Date().toISOString())}\nถ้าเห็นข้อความนี้ แปลว่าตั้งค่าถูกต้องแล้ว`;
  const results = [];
  for (const channel of channels) {
    const r = await send(config, channel, text);
    let detail = r.ok ? "ส่งแล้ว" : r.error;
    if (r.ok && channel === "line") detail += await lineQuotaNote(config.line.token);
    results.push({ channel, ok: r.ok, detail });
  }
  saveState();
  return results;
}

/** โควตาข้อความของ LINE OA เดือนนี้ (ถ้าถามไม่ได้ก็ข้ามไป) */
async function lineQuotaNote(token: string): Promise<string> {
  const headers = { authorization: `Bearer ${token}` };
  const [quota, used] = await Promise.all([
    call("LINE", `${lineApi()}/v2/bot/message/quota`, { headers }),
    call("LINE", `${lineApi()}/v2/bot/message/quota/consumption`, { headers }),
  ]);
  if (!quota.ok || !used.ok) return "";
  const q = quota.body as { type?: string; value?: number };
  const u = used.body as { totalUsage?: number };
  if (typeof u.totalUsage !== "number") return "";
  return q.type === "limited" && typeof q.value === "number"
    ? ` (เดือนนี้ใช้ไป ${u.totalUsage} จาก ${q.value} ข้อความ)`
    : ` (เดือนนี้ใช้ไป ${u.totalUsage} ข้อความ)`;
}

/** แชทที่เพิ่งคุยกับบอท Telegram: ใช้หา Chat ID โดยไม่ต้องไปเปิดดูเอง; token ว่าง = ใช้ค่าที่บันทึกไว้ */
export async function findTelegramChats(tokenInput: string): Promise<TelegramChat[]> {
  const token = tokenInput.trim() || readConfig().telegram.token;
  if (!token) throw new UserError("ใส่ Bot token ของ Telegram ก่อน");
  if (!/^\d+:[A-Za-z0-9_-]{20,}$/.test(token)) throw new UserError("Bot token ของ Telegram ไม่ถูกรูปแบบ");

  const r = await call("Telegram", `${telegramApi()}/bot${token}/getUpdates`, {});
  if (!r.ok) {
    if (r.status === 401 || r.status === 404) throw new UserError("Bot token ของ Telegram ไม่ถูกต้อง");
    if (r.status === 409) throw new UserError("บอทนี้ถูกตั้ง webhook ไว้กับระบบอื่น จึงค้นหาแชทไม่ได้ ให้ใส่ Chat ID เอง");
    throw new UserError(r.status === 0 ? r.detail : `Telegram ตอบกลับ ${r.status}${r.detail ? `: ${r.detail}` : ""}`);
  }

  type Chat = { id: number; type?: string; title?: string; first_name?: string; last_name?: string; username?: string };
  type Update = Record<string, { chat?: Chat } | undefined>;
  const kinds: Record<string, string> = { private: "แชทส่วนตัว", group: "กลุ่ม", supergroup: "กลุ่ม", channel: "ช่อง" };
  const chats = new Map<string, TelegramChat>();
  for (const update of ((r.body as { result?: Update[] })?.result ?? []) as Update[]) {
    for (const key of ["message", "edited_message", "channel_post", "my_chat_member"]) {
      const chat = update[key]?.chat;
      if (!chat || typeof chat.id !== "number") continue;
      const name = chat.title ?? ([chat.first_name, chat.last_name].filter(Boolean).join(" ") || chat.username || "ไม่มีชื่อ");
      chats.set(String(chat.id), { id: String(chat.id), label: `${kinds[chat.type ?? ""] ?? "แชท"}: ${name}`.slice(0, 80) });
    }
  }
  return [...chats.values()];
}
