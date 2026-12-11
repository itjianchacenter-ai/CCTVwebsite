import { cameras, type Camera } from "@/config/cameras";

export type { Camera };

export function listCameras(): Camera[] {
  return cameras;
}

export function getCamera(id: string): Camera | undefined {
  return cameras.find((c) => c.id === id);
}

/** path บน MediaMTX ที่บันทึกภาพของกล้องนี้ไว้ (ใช้กับ playback) */
export function recordingPath(c: Camera): string {
  return c.recordQuality === "main" ? c.streamPath : (c.subStreamPath ?? c.streamPath);
}

export function listSites(): string[] {
  return [...new Set(cameras.map((c) => c.site))];
}

/** ข้อมูลกล้องที่ส่งให้ client ได้: ไม่มี IP และ URL ภายใน VPN */
export type PublicCamera = Pick<Camera, "id" | "name" | "site" | "location" | "status" | "recording">;

export function toPublicCamera(c: Camera): PublicCamera {
  return { id: c.id, name: c.name, site: c.site, location: c.location, status: c.status, recording: c.recording };
}
