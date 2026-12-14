"use client";

import Link from "next/link";
import type { PublicCamera } from "@/lib/cameras";
import { HlsPlayer, type StreamQuality } from "./hls-player";
import { SnapshotImage } from "./snapshot-image";

/** ช่องแสดงภาพกล้อง 1 ตัว: โหมด live ใช้สตรีม HLS (grid ใช้ภาพย่อย "sub"), โหมด mock ใช้ภาพนิ่งรีเฟรช */
export function CameraView({
  camera,
  live,
  quality = "sub",
  refreshMs,
  controls,
  linkToDetail = true,
}: {
  camera: PublicCamera;
  live: boolean;
  quality?: StreamQuality;
  refreshMs?: number;
  controls?: boolean;
  linkToDetail?: boolean;
}) {
  const offline = camera.status === "offline";
  return (
    <div className="group relative aspect-video overflow-hidden rounded-lg border border-white/10 bg-black">
      {live ? (
        // โหมด live: เปิดตัวเล่นไว้เสมอ แม้สถานะล่าสุดจะออฟไลน์ เพราะตัวเล่นต่อใหม่เองเมื่อสัญญาณกลับมา
        <HlsPlayer cameraId={camera.id} quality={quality} controls={controls} />
      ) : offline ? (
        <div className="grid h-full w-full place-items-center text-sm text-zinc-500">ไม่มีสัญญาณ</div>
      ) : (
        <SnapshotImage cameraId={camera.id} alt={camera.name} refreshMs={refreshMs} />
      )}

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/70 to-transparent px-2 py-1.5 text-xs">
        <span className="truncate">
          <span className="font-medium">{camera.name}</span>
          <span className="ml-1.5 text-zinc-300">· {camera.site}</span>
        </span>
        <span className="flex items-center gap-1">
          {camera.recording && !offline && <span className="rounded bg-red-600 px-1 text-[10px] font-bold">REC</span>}
          <span className={`h-2 w-2 rounded-full ${offline ? "bg-red-500" : camera.status === "unknown" ? "bg-zinc-500" : "bg-emerald-400"}`} />
        </span>
      </div>

      {linkToDetail && (
        <Link href={`/cameras/${camera.id}`} className="absolute inset-0" aria-label={`ดูกล้อง ${camera.name}`} />
      )}
    </div>
  );
}
