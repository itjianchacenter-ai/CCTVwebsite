import type { Camera } from "./cameras";

/**
 * เหตุการณ์ของระบบ (ใช้ร่วมกันทั้ง server และ client)
 * โหมด live: มาจากตัวเฝ้าสถานะ (src/lib/monitor.ts) = สาขา/กล้องหลุดและกลับมา
 * โหมด mock: ข้อมูลตัวอย่างจาก sampleEvents()
 */
export type EventType =
  | "site_down"
  | "site_up"
  | "offline"
  | "online"
  | "gateway_down"
  | "gateway_up"
  | "motion"
  | "tamper"
  | "recording_error";
export type Severity = "info" | "warning" | "critical";

export type CctvEvent = {
  id: string;
  type: EventType;
  severity: Severity;
  message: string;
  at: string; // ISO
  cameraId?: string;
  cameraName?: string;
  siteCode?: string;
  siteName?: string;
};

export const EVENT_LABELS: Record<EventType, string> = {
  site_down: "สาขาติดต่อไม่ได้",
  site_up: "สาขากลับมาเชื่อมต่อ",
  offline: "กล้องออฟไลน์",
  online: "กล้องกลับมาออนไลน์",
  gateway_down: "ติดต่อเครื่องบันทึกไม่ได้",
  gateway_up: "เครื่องบันทึกกลับมาแล้ว",
  motion: "ตรวจพบการเคลื่อนไหว",
  tamper: "กล้องถูกบัง/ขยับ",
  recording_error: "บันทึกภาพล้มเหลว",
};

export const EVENT_SEVERITY: Record<EventType, Severity> = {
  site_down: "critical",
  site_up: "info",
  offline: "warning",
  online: "info",
  gateway_down: "critical",
  gateway_up: "info",
  motion: "info",
  tamper: "warning",
  recording_error: "warning",
};

/** ประเภทที่ระบบสร้างได้จริงในโหมด live (ยังไม่มี AI/ตรวจจับการเคลื่อนไหว) */
export const LIVE_EVENT_TYPES: EventType[] = ["site_down", "site_up", "offline", "online", "gateway_down", "gateway_up"];

/** เหตุการณ์ตัวอย่างสำหรับโหมด mock */
export function sampleEvents(cams: Camera[], now = Date.now()): CctvEvent[] {
  const types: EventType[] = ["motion", "motion", "offline", "motion", "tamper", "online", "recording_error"];
  return Array.from({ length: 24 }, (_, i) => {
    const cam = cams[(i * 7) % cams.length];
    const type = types[i % types.length];
    return {
      id: `sample-${i + 1}`,
      type,
      severity: EVENT_SEVERITY[type],
      message: `${EVENT_LABELS[type]} ที่ ${cam.name} (${cam.site})`,
      at: new Date(now - i * 37 * 60 * 1000).toISOString(),
      cameraId: cam.id,
      cameraName: cam.name,
      siteCode: cam.siteCode,
      siteName: cam.site,
    };
  });
}

export function formatThaiDateTime(iso: string): string {
  return new Intl.DateTimeFormat("th-TH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Bangkok",
  }).format(new Date(iso));
}
