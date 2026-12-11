"use client";

import { useEffect, useMemo, useState } from "react";

type Span = { start: string; duration: number };
type Segment = { start: number; end: number }; // epoch ms

const DAY_MS = 24 * 60 * 60 * 1000;
/** ขอวิดีโอทีละช่วง แล้วต่อช่วงถัดไปอัตโนมัติเมื่อเล่นจบ */
const CLIP_SECONDS = 600;

const timeFormat = new Intl.DateTimeFormat("th-TH", {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
  timeZone: "Asia/Bangkok",
});

/** ใช้ key={cameraId + date} จากหน้าแม่ เพื่อรีเซ็ต state เมื่อเปลี่ยนกล้อง/วัน */
export function PlaybackViewer({ cameraId, date }: { cameraId: string; date: string }) {
  const dayStart = useMemo(() => Date.parse(`${date}T00:00:00+07:00`), [date]);
  const [segments, setSegments] = useState<Segment[] | null>(null);
  const [mock, setMock] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [clip, setClip] = useState<{ start: number; seconds: number } | null>(null);
  const [position, setPosition] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    fetch(`/api/playback/${cameraId}/list?date=${date}`, { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json();
        if (!alive) return;
        if (!res.ok) throw new Error(body.error ?? "โหลดรายการบันทึกไม่ได้");
        setMock(Boolean(body.mock));
        setSegments(
          (body.spans as Span[]).map((s) => {
            const start = Date.parse(s.start);
            return { start, end: start + s.duration * 1000 };
          }),
        );
      })
      .catch((err: Error) => alive && setError(err.message));
    return () => {
      alive = false;
    };
  }, [cameraId, date]);

  /** เริ่มเล่นที่เวลา t (ถ้าตกช่วงที่ไม่มีไฟล์ จะข้ามไปช่วงบันทึกถัดไป) */
  function playAt(t: number) {
    if (!segments) return;
    const seg = segments.find((s) => t >= s.start && t < s.end) ?? segments.find((s) => s.start > t);
    if (!seg) {
      setError("ไม่มีภาพบันทึกหลังจากเวลานี้");
      return;
    }
    const start = Math.max(t, seg.start);
    const seconds = Math.min(CLIP_SECONDS, (seg.end - start) / 1000);
    setError(null);
    setClip({ start, seconds });
    setPosition(start);
  }

  function onTimelineClick(e: React.MouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    playAt(dayStart + ((e.clientX - rect.left) / rect.width) * DAY_MS);
  }

  function onJump(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const value = String(new FormData(e.currentTarget).get("time") ?? "");
    const [h, m] = value.split(":").map(Number);
    if (!Number.isNaN(h) && !Number.isNaN(m)) playAt(dayStart + (h * 60 + m) * 60_000);
  }

  const src = clip
    ? `/api/playback/${cameraId}/video?start=${encodeURIComponent(new Date(clip.start).toISOString())}&duration=${clip.seconds.toFixed(3)}`
    : null;
  const totalHours = segments ? segments.reduce((sum, s) => sum + (s.end - s.start), 0) / 3600_000 : 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="relative grid aspect-video max-h-[60vh] w-full place-items-center overflow-hidden rounded-xl border border-white/10 bg-black text-sm text-zinc-500">
        {src && !mock ? (
          <video
            key={src}
            src={src}
            className="h-full w-full object-contain"
            autoPlay
            controls
            playsInline
            onTimeUpdate={(e) => clip && setPosition(clip.start + e.currentTarget.currentTime * 1000)}
            onEnded={() => clip && playAt(clip.start + clip.seconds * 1000)}
            onError={() => setError("เล่นไฟล์บันทึกไม่ได้ (ตรวจสอบ MediaMTX / VPN)")}
          />
        ) : (
          <p className="px-4 text-center">
            {mock
              ? clip
                ? `โหมดจำลอง: เลือกเวลา ${timeFormat.format(clip.start)} แล้ว (ไม่มีวิดีโอจริง)`
                : "โหมดจำลอง: คลิกไทม์ไลน์เพื่อเลือกเวลา"
              : "คลิกที่ไทม์ไลน์ หรือกรอกเวลาเพื่อเริ่มเล่น"}
          </p>
        )}
        {position !== null && (
          <span className="absolute left-3 top-3 rounded bg-black/70 px-2 py-0.5 font-mono text-xs text-white">
            {timeFormat.format(position)}
          </span>
        )}
      </div>

      <div className="rounded-xl border border-white/10 bg-zinc-900 p-4">
        <div className="mb-3 flex flex-wrap items-center gap-3 text-sm">
          <span className="text-zinc-400">
            ไทม์ไลน์การบันทึก
            {segments && ` · บันทึกไว้ ${totalHours.toFixed(1)} ชม.`}
          </span>
          <div className="ml-auto flex items-center gap-2">
            <button
              disabled={position === null}
              onClick={() => position !== null && playAt(position - 60_000)}
              className="rounded-md border border-white/10 px-2 py-1 hover:bg-white/5 disabled:opacity-30"
            >
              ◀ 1 นาที
            </button>
            <button
              disabled={position === null}
              onClick={() => position !== null && playAt(position + 60_000)}
              className="rounded-md border border-white/10 px-2 py-1 hover:bg-white/5 disabled:opacity-30"
            >
              1 นาที ▶
            </button>
            <form onSubmit={onJump} className="flex items-center gap-1">
              <input type="time" name="time" required className="rounded-md border border-white/10 bg-zinc-950 px-2 py-1" />
              <button className="rounded-md bg-emerald-600 px-3 py-1 font-medium hover:bg-emerald-500">ไป</button>
            </form>
          </div>
        </div>

        <div
          role="slider"
          aria-label="เลือกเวลาที่จะเล่น"
          aria-valuemin={0}
          aria-valuemax={24}
          aria-valuenow={position !== null ? (position - dayStart) / 3600_000 : 0}
          tabIndex={0}
          onClick={onTimelineClick}
          className="relative h-10 cursor-pointer overflow-hidden rounded bg-zinc-800"
        >
          {segments?.map((s) => (
            <div
              key={s.start}
              className="absolute inset-y-0 bg-emerald-500/60"
              style={{
                left: `${((s.start - dayStart) / DAY_MS) * 100}%`,
                width: `${Math.max(((s.end - s.start) / DAY_MS) * 100, 0.1)}%`,
              }}
              title={`${timeFormat.format(s.start)} – ${timeFormat.format(s.end)}`}
            />
          ))}
          {position !== null && (
            <div className="absolute inset-y-0 w-0.5 bg-white" style={{ left: `${((position - dayStart) / DAY_MS) * 100}%` }} />
          )}
          {segments === null && !error && <div className="absolute inset-0 animate-pulse bg-white/5" />}
        </div>
        <div className="mt-1 flex justify-between font-mono text-[10px] text-zinc-500">
          {[0, 3, 6, 9, 12, 15, 18, 21, 24].map((h) => (
            <span key={h}>{String(h).padStart(2, "0")}:00</span>
          ))}
        </div>

        {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
        {segments?.length === 0 && <p className="mt-3 text-sm text-zinc-500">ไม่มีไฟล์บันทึกในวันนี้</p>}
      </div>
    </div>
  );
}
