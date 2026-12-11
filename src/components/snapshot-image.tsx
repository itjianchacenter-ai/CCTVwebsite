"use client";

import { useEffect, useState } from "react";

/** ภาพนิ่งที่รีเฟรชเองทุก ๆ refreshMs (ใช้กับ grid หลายกล้องเพื่อประหยัดแบนด์วิดท์ VPN) */
export function SnapshotImage({ cameraId, alt, refreshMs = 5000 }: { cameraId: string; alt: string; refreshMs?: number }) {
  const [tick, setTick] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setTick((t) => t + 1), refreshMs);
    return () => clearInterval(timer);
  }, [refreshMs]);

  if (failed) {
    return (
      <div className="grid h-full w-full place-items-center bg-zinc-900 text-xs text-zinc-500">
        โหลดภาพไม่ได้
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element -- ภาพสดเปลี่ยนตลอด ไม่ควรผ่าน image optimizer
    <img
      src={`/api/cameras/${cameraId}/snapshot?t=${tick}`}
      alt={alt}
      className="h-full w-full object-cover"
      onError={() => setFailed(true)}
      onLoad={() => setFailed(false)}
    />
  );
}
