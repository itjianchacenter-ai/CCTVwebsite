"use client";

import { useEffect, useRef, useState } from "react";

export type StreamQuality = "main" | "sub";

/** เล่น HLS ที่ proxy ผ่าน /api/stream/{id}/{quality}/index.m3u8 (Safari เล่นเองได้, browser อื่นใช้ hls.js) */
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
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const src = `/api/stream/${cameraId}/${quality}/index.m3u8`;
    let destroy: (() => void) | undefined;
    let cancelled = false;

    if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = src;
    } else {
      import("hls.js").then(({ default: Hls }) => {
        if (cancelled) return;
        if (!Hls.isSupported()) {
          setError("browser นี้ไม่รองรับ HLS");
          return;
        }
        const hls = new Hls({ lowLatencyMode: true, liveSyncDurationCount: 2 });
        hls.on(Hls.Events.ERROR, (_e, data) => {
          if (data.fatal) setError("เชื่อมต่อสตรีมไม่ได้ (ตรวจสอบ VPN/gateway)");
        });
        hls.loadSource(src);
        hls.attachMedia(video);
        destroy = () => hls.destroy();
      });
    }

    return () => {
      cancelled = true;
      destroy?.();
    };
  }, [cameraId, quality]);

  return (
    <div className="relative h-full w-full bg-black">
      <video ref={videoRef} className="h-full w-full object-contain" autoPlay muted playsInline controls={controls} />
      {error && (
        <div className="absolute inset-0 grid place-items-center bg-black/70 p-4 text-center text-xs text-red-300">
          {error}
        </div>
      )}
    </div>
  );
}
