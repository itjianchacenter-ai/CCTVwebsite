import { cameras, sites, type Camera, type Site } from "@/config/cameras";
import type { CameraState } from "./status-shared";

export type { Camera, Site };

export function listSiteInfos(): Site[] {
  return sites;
}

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
export type PublicCamera = Pick<Camera, "id" | "name" | "site" | "location" | "recording"> & { status: CameraState };

/** status: สถานะจริงจากตัวเฝ้าสถานะ (ถ้าไม่ส่งมา ใช้ค่าตั้งต้นจากไฟล์ config) */
export function toPublicCamera(c: Camera, status: CameraState = c.status): PublicCamera {
  return { id: c.id, name: c.name, site: c.site, location: c.location, status, recording: c.recording };
}
