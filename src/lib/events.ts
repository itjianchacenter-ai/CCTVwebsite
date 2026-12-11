import { listCameras } from "./cameras";

export type EventType = "motion" | "offline" | "tamper" | "recording_error";
export type Severity = "info" | "warning" | "critical";

export type CctvEvent = {
  id: string;
  cameraId: string;
  cameraName: string;
  type: EventType;
  severity: Severity;
  message: string;
  at: string; // ISO
};

export const EVENT_LABELS: Record<EventType, string> = {
  motion: "ตรวจพบการเคลื่อนไหว",
  offline: "กล้องออฟไลน์",
  tamper: "กล้องถูกบัง/ขยับ",
  recording_error: "บันทึกภาพล้มเหลว",
};

/**
 * เหตุการณ์ตัวอย่าง: ในระบบจริงให้ดึงจาก NVR/VMS หรือฐานข้อมูล
 */
export function listEvents(opts: { cameraId?: string; type?: EventType } = {}): CctvEvent[] {
  const cams = listCameras();
  const now = Date.now();
  const types: EventType[] = ["motion", "motion", "motion", "offline", "tamper", "recording_error"];
  const severity: Record<EventType, Severity> = {
    motion: "info",
    offline: "critical",
    tamper: "warning",
    recording_error: "warning",
  };

  const events: CctvEvent[] = Array.from({ length: 24 }, (_, i) => {
    const cam = cams[(i * 7) % cams.length];
    const type = cam.status === "offline" && i % 2 === 0 ? "offline" : types[i % types.length];
    return {
      id: `evt-${i + 1}`,
      cameraId: cam.id,
      cameraName: cam.name,
      type,
      severity: severity[type],
      message: `${EVENT_LABELS[type]} ที่ ${cam.name} (${cam.site})`,
      at: new Date(now - i * 37 * 60 * 1000).toISOString(),
    };
  });

  return events.filter(
    (e) => (!opts.cameraId || e.cameraId === opts.cameraId) && (!opts.type || e.type === opts.type),
  );
}

export function formatThaiDateTime(iso: string): string {
  return new Intl.DateTimeFormat("th-TH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Bangkok",
  }).format(new Date(iso));
}
