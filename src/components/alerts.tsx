"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { AlertsResponse, WebAlert } from "@/lib/notify-shared";
import { formatDuration } from "@/lib/status-shared";

/**
 * แจ้งเตือนบนหน้าเว็บ: ปุ่มกระดิ่งบนแถบบน + การ์ดมุมล่างขวา + เสียง เมื่อสาขา/เครื่องบันทึกหลุด
 * ถามรายการที่หลุดอยู่จาก /api/alerts เป็นระยะ ไม่ต้องต่อบริการภายนอก
 * การ์ดอยู่เหนือโหมดจอมอนิเตอร์ (z-50) จึงเห็นบนจอที่เปิดค้างด้วย
 * ค่าเสียง/การรับทราบ เก็บแยกแต่ละเครื่องใน localStorage
 */

const POLL_MS = 20_000;
const MAX_LINES = 8;
const KEY_SOUND = "cctv-alert-sound";
const KEY_DESKTOP = "cctv-alert-desktop";
const KEY_ACKED = "cctv-alert-acked";

const stored = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // เบราว์เซอร์ปิด localStorage
  }
};
const store = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {}
};
const soundOn = () => stored(KEY_SOUND) !== "off";
const desktopOn = () => stored(KEY_DESKTOP) === "on" && typeof Notification !== "undefined" && Notification.permission === "granted";
const ackedIds = (): string[] => {
  try {
    const value: unknown = JSON.parse(stored(KEY_ACKED) ?? "[]");
    return Array.isArray(value) ? value.map(String) : [];
  } catch {
    return [];
  }
};

/** เบราว์เซอร์ให้เล่นเสียงได้หลังผู้ใช้คลิก/กดปุ่มบนหน้าอย่างน้อย 1 ครั้ง */
const audioLocked = () => typeof navigator !== "undefined" && navigator.userActivation?.hasBeenActive === false;

let audio: AudioContext | null = null;
function beep(kind: "down" | "up"): void {
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") void audio.resume();
    const tones = kind === "down" ? [880, 880, 880] : [660];
    tones.forEach((frequency, i) => {
      const at = audio!.currentTime + i * 0.3;
      const oscillator = audio!.createOscillator();
      const gain = audio!.createGain();
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.3, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.22);
      oscillator.connect(gain).connect(audio!.destination);
      oscillator.start(at);
      oscillator.stop(at + 0.25);
    });
  } catch {
    // ไม่มีเสียงก็ยังเห็นการ์ดแจ้งเตือน
  }
}

function describe(alert: WebAlert): string {
  if (alert.kind === "gateway") return "เว็บติดต่อเครื่องบันทึกไม่ได้";
  if (alert.kind === "camera") return `${alert.name} ไม่มีสัญญาณ`;
  return `${alert.name} ติดต่อไม่ได้ทั้งสาขา`;
}

function desktopNotify(title: string, alerts: WebAlert[]): void {
  if (!desktopOn()) return;
  try {
    new Notification(title, { body: alerts.slice(0, 5).map(describe).join("\n"), tag: "cctv-alert" });
  } catch {}
}

export function Alerts() {
  const [data, setData] = useState<AlertsResponse | null>(null);
  const [now, setNow] = useState(0);
  const [open, setOpen] = useState(false);
  const [recovered, setRecovered] = useState<WebAlert[]>([]);
  const [sound, setSound] = useState(true);
  const [desktop, setDesktop] = useState(false);
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let seen: Map<string, WebAlert> | null = null;
    let hideRecovered: ReturnType<typeof setTimeout> | undefined;

    async function load() {
      let next: AlertsResponse;
      try {
        const res = await fetch("/api/alerts", { cache: "no-store" });
        if (!res.ok) return; // session หมดอายุ ฯลฯ: รอบหน้าลองใหม่
        next = (await res.json()) as AlertsResponse;
      } catch {
        return;
      }
      if (cancelled) return;

      // โหมดจำลอง: เวลาเริ่มหลุดเลื่อนตามเวลาปัจจุบัน จึงใช้แค่ key
      const idOf = (a: WebAlert) => (next.sample ? a.key : `${a.key}@${a.since}`);
      const current = new Map(next.alerts.map((a) => [idOf(a), a]));
      if (seen) {
        const fresh = [...current].filter(([id]) => !seen!.has(id)).map(([, a]) => a);
        const gone = [...seen].filter(([id]) => !current.has(id)).map(([, a]) => a);
        if (fresh.length) {
          setOpen(true);
          if (soundOn()) beep("down");
          desktopNotify("CCTV: มีรายการติดต่อไม่ได้", fresh);
        }
        if (gone.length && next.recovery) {
          setRecovered(gone);
          clearTimeout(hideRecovered);
          hideRecovered = setTimeout(() => setRecovered([]), 20_000);
          if (soundOn() && !fresh.length) beep("up");
        }
      } else {
        // เปิดหน้าครั้งแรก: แสดงการ์ดถ้ามีรายการที่ยังไม่ได้กดรับทราบ (ไม่ส่งเสียง)
        const acked = new Set(ackedIds());
        if ([...current.keys()].some((id) => !acked.has(id))) setOpen(true);
        setSound(soundOn());
        setDesktop(desktopOn());
      }
      seen = current;
      setData(next);
      setNow(Date.now());
      setLocked(audioLocked());
    }

    void load();
    const timer = setInterval(load, POLL_MS);
    // คลิก/กดปุ่มครั้งแรก = เบราว์เซอร์ยอมให้เล่นเสียงแล้ว
    const unlock = () => setLocked(false);
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      cancelled = true;
      clearInterval(timer);
      clearTimeout(hideRecovered);
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  if (!data?.enabled) return null;

  const alerts = data.alerts;
  const idOf = (a: WebAlert) => (data.sample ? a.key : `${a.key}@${a.since}`);

  function acknowledge() {
    store(KEY_ACKED, JSON.stringify(alerts.map(idOf)));
    setOpen(false);
  }

  function toggleSound(on: boolean) {
    store(KEY_SOUND, on ? "on" : "off");
    setSound(on);
    setLocked(false); // การคลิกนี้ทำให้เบราว์เซอร์ยอมเล่นเสียงแล้ว
    if (on) beep("up");
  }

  async function toggleDesktop(on: boolean) {
    if (on && (await Notification.requestPermission()) !== "granted") {
      setDesktop(false);
      return;
    }
    store(KEY_DESKTOP, on ? "on" : "off");
    setDesktop(on);
  }

  const canDesktop = typeof Notification !== "undefined" && typeof window !== "undefined" && window.isSecureContext;

  return (
    <>
      <button
        type="button"
        onClick={() => (open ? acknowledge() : setOpen(true))}
        aria-label={alerts.length ? `การแจ้งเตือน: หลุดอยู่ ${alerts.length} รายการ` : "การแจ้งเตือน"}
        aria-expanded={open}
        className={`relative rounded-md border px-2.5 py-1 text-sm hover:bg-white/5 ${alerts.length ? "border-red-500/60 text-red-300" : "border-white/10"}`}
      >
        {sound ? "🔔" : "🔕"}
        {alerts.length > 0 && (
          <span className="absolute -right-2 -top-2 grid h-5 min-w-5 place-items-center rounded-full bg-red-500 px-1 text-[11px] font-bold text-white">
            {alerts.length}
          </span>
        )}
      </button>

      <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-3 [&>*]:pointer-events-auto">
        {recovered.length > 0 && (
          <div
            role="status"
            className="rounded-xl border border-emerald-500/60 bg-zinc-950 p-4 text-sm shadow-2xl shadow-black/60"
          >
            <p className="font-semibold text-emerald-300">🟢 กลับมาเชื่อมต่อแล้ว {recovered.length} รายการ</p>
            <p className="mt-1 text-zinc-300">
              {recovered
                .slice(0, 5)
                .map((a) => a.name)
                .join(", ")}
              {recovered.length > 5 && ` และอีก ${recovered.length - 5} รายการ`}
            </p>
          </div>
        )}
        {open && (
          <section
            aria-label="การแจ้งเตือน"
            className={`rounded-xl border bg-zinc-950 p-4 text-sm shadow-2xl shadow-black/60 ${
              alerts.length ? "border-red-500/70" : "border-white/15"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <h2 role={alerts.length ? "alert" : undefined} className={`font-semibold ${alerts.length ? "text-red-300" : "text-zinc-200"}`}>
                {alerts.length ? `🔴 ติดต่อไม่ได้อยู่ ${alerts.length} รายการ` : "ไม่มีสาขาที่หลุดอยู่"}
              </h2>
              <button type="button" onClick={acknowledge} className="shrink-0 rounded-md border border-white/15 px-2.5 py-1 text-xs hover:bg-white/5">
                {alerts.length ? "รับทราบ" : "ปิด"}
              </button>
            </div>

            {alerts.length > 0 && (
              <ul className="mt-3 space-y-1.5">
                {alerts.slice(0, MAX_LINES).map((a) => (
                  <li key={idOf(a)} className="flex justify-between gap-3">
                    <span className="min-w-0 truncate">{describe(a)}</span>
                    <span className="shrink-0 text-zinc-400">{formatDuration(now - Date.parse(a.since))}</span>
                  </li>
                ))}
                {alerts.length > MAX_LINES && <li className="text-zinc-400">และอีก {alerts.length - MAX_LINES} รายการ</li>}
              </ul>
            )}
            {data.sample && alerts.length > 0 && <p className="mt-2 text-xs text-amber-300">ข้อมูลตัวอย่าง (เว็บอยู่ในโหมดจำลอง)</p>}

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/10 pt-3 text-xs text-zinc-300">
              <Link href="/branches" onClick={() => setOpen(false)} className="text-emerald-400 hover:underline">
                ดูสถานะสาขา
              </Link>
              <label className="flex items-center gap-1.5">
                <input type="checkbox" checked={sound} onChange={(e) => toggleSound(e.target.checked)} className="accent-emerald-500" />
                เสียงเตือน
              </label>
              {canDesktop && (
                <label className="flex items-center gap-1.5">
                  <input type="checkbox" checked={desktop} onChange={(e) => void toggleDesktop(e.target.checked)} className="accent-emerald-500" />
                  แจ้งเตือนของเบราว์เซอร์
                </label>
              )}
            </div>
            {sound && locked && (
              <p className="mt-2 text-xs text-amber-300">เบราว์เซอร์ยังไม่ยอมให้เล่นเสียง คลิกที่หน้านี้ 1 ครั้งเพื่อเปิดเสียงเตือน</p>
            )}
          </section>
        )}
      </div>

    </>
  );
}
