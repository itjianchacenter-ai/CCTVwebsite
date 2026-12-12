"use client";

import { useEffect, useRef, useState } from "react";

export type StreamQuality = "main" | "sub";

/** ภาพค้างนานเท่านี้ถือว่าสตรีมหลุด → ต่อใหม่ */
const STALL_MS = 20_000;
const RETRY_MIN_MS = 3_000;
const RETRY_MAX_MS = 15_000;

/**
 * เล่น HLS ที่ proxy ผ่าน /api/stream/{id}/{quality}/index.m3u8 (Safari เล่นเองได้, browser อื่นใช้ hls.js)
 * ถ้าสตรีมหลุดหรือภาพค้าง จะต่อใหม่เองเรื่อยๆ (จอที่เปิดค้างทั้งวันไม่ต้องมีคนมากด refresh)
 */
export function HlsPlayer({
  cameraId,
  quality = "main",
  controls = false,
}: {
  cameraId: string;
  quality?: StreamQuality;
  controls?: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const failures = useRef(0);
  const [attempt, setAttempt] = useState(0);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const src = `/api/stream/${cameraId}/${quality}/index.m3u8`;
    let destroy: (() => void) | undefined;
    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    /** ทิ้งตัวเล่นเดิมแล้วสร้างใหม่ (หน่วงนานขึ้นเรื่อยๆ ถ้ายังต่อไม่ได้) */
    const reconnect = () => {
      if (cancelled || retryTimer) return;
      setMessage("สัญญาณหลุด กำลังเชื่อมต่อใหม่…");
      const delay = Math.min(RETRY_MAX_MS, RETRY_MIN_MS * 2 ** failures.current);
      failures.current += 1;
      retryTimer = setTimeout(() => setAttempt((n) => n + 1), delay);
    };

    let lastTime = -1;
    let lastProgress = Date.now();
    const onProgress = () => {
      if (video.currentTime === lastTime) return;
      lastTime = video.currentTime;
      lastProgress = Date.now();
      failures.current = 0;
      setMessage(null);
    };
    video.addEventListener("timeupdate", onProgress);
    // สั่งเล่นเองเมื่อภาพพร้อม: พึ่ง attribute autoplay อย่างเดียวบางครั้ง browser ไม่เริ่มเล่นให้ (ภาพค้างที่เฟรมแรก)
    const start = () => {
      video.play().catch(() => {});
    };
    video.addEventListener("canplay", start, { once: true });
    // แท็บที่ถูกซ่อน browser อาจหยุดวิดีโอเอง → ไม่นับเป็นสัญญาณหลุด และเริ่มจับเวลาใหม่เมื่อกลับมาเปิด
    const onVisibility = () => {
      lastProgress = Date.now();
    };
    document.addEventListener("visibilitychange", onVisibility);
    const watchdog = setInterval(() => {
      const pausedByUser = video.paused && lastTime > 0;
      if (!document.hidden && !pausedByUser && Date.now() - lastProgress > STALL_MS) reconnect();
    }, 5_000);

    if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = src;
      video.addEventListener("error", reconnect);
      destroy = () => {
        video.removeEventListener("error", reconnect);
        video.removeAttribute("src");
        video.load();
      };
    } else {
      import("hls.js").then(({ default: Hls }) => {
        if (cancelled) return;
        if (!Hls.isSupported()) {
          setMessage("browser นี้ไม่รองรับ HLS");
          return;
        }
        // backBufferLength: ทิ้งภาพที่เล่นผ่านไปแล้ว กันหน่วยความจำโตเมื่อเปิดค้างหลายวัน
        const hls = new Hls({ lowLatencyMode: true, liveSyncDurationCount: 2, backBufferLength: 30 });
        hls.on(Hls.Events.ERROR, (_e, data) => {
          if (data.fatal) reconnect();
        });
        hls.loadSource(src);
        hls.attachMedia(video);
        destroy = () => hls.destroy();
      });
    }

    return () => {
      cancelled = true;
      clearTimeout(retryTimer);
      clearInterval(watchdog);
      video.removeEventListener("timeupdate", onProgress);
      video.removeEventListener("canplay", start);
      document.removeEventListener("visibilitychange", onVisibility);
      destroy?.();
    };
  }, [cameraId, quality, attempt]);

  return (
    <div className="relative h-full w-full bg-black">
      <video ref={videoRef} className="h-full w-full object-contain" autoPlay muted playsInline controls={controls} />
      {message && (
        <div className="absolute inset-0 grid place-items-center bg-black/70 p-4 text-center text-xs text-amber-200">
          {message}
        </div>
      )}
    </div>
  );
}
