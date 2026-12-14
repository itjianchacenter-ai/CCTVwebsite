import { generatedCameras, generatedSites } from "./cameras.generated";

/**
 * รายการกล้องมาจาก data/cameras.csv → `npm run gen:cameras` → cameras.generated.ts
 * (ไม่ต้องแก้ไฟล์นี้เมื่อเพิ่ม/ลบกล้อง ให้แก้ CSV แทน)
 *
 * - ip เป็น IP ภายในสาขา เข้าถึงได้ผ่าน VPN เท่านั้น (ควรจอง IP ไว้ใน DHCP ของ router)
 * - streamPath    = path บน MediaMTX ของภาพหลัก (Tapo: rtsp://.../stream1, 2K)
 * - subStreamPath = path ของภาพย่อย (Tapo: rtsp://.../stream2, ความละเอียดต่ำ) ใช้ใน grid
 *   เช่น STREAM_GATEWAY_URL=http://127.0.0.1:8888 และ streamPath=s01-c01
 *   จะได้ HLS ที่ http://127.0.0.1:8888/s01-c01/index.m3u8
 * - snapshotUrl ไม่ต้องใส่สำหรับ Tapo (กล้องไม่มี URL ภาพนิ่ง)
 */
export type CameraStatus = "online" | "offline";

export type Camera = {
  id: string;
  name: string;
  siteCode: string;
  site: string;
  location: string;
  ip: string;
  mac?: string;
  model: string;
  resolution: string;
  streamPath: string;
  subStreamPath?: string;
  snapshotUrl?: string;
  /** ค่าตั้งต้นจากไฟล์ config; สถานะจริงมาจากตัวเฝ้าสถานะ (src/lib/monitor.ts) */
  status: CameraStatus;
  recording: boolean;
  /** ภาพที่บันทึกที่ server กลาง: sub = stream2 720p, main = stream1 2K */
  recordQuality?: "main" | "sub";
};

/** สาขา (จาก data/sites.csv): subnet และ routerIp เป็น IP ภายใน VPN */
export type Site = { code: string; name: string; subnet: string; routerIp: string };

export const cameras: Camera[] = generatedCameras;
export const sites: Site[] = generatedSites;
