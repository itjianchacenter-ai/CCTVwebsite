/** ชนิดข้อมูลสถานะกล้อง/สาขา ใช้ร่วมกันทั้ง server และ client (ห้าม import ของ node:* ในไฟล์นี้) */

/** unknown = ยังไม่มีข้อมูล (เช่น กล้องที่ไม่ได้บันทึก จึงไม่ได้ดึงภาพตลอดเวลา) */
export type CameraState = "online" | "offline" | "unknown";

/**
 * ok      = กล้องที่เฝ้าอยู่มีสัญญาณครบ
 * partial = บางตัวไม่มีสัญญาณ (VPN ยังต่ออยู่ ปัญหาอยู่ที่ตัวกล้อง/สาย/ไฟ)
 * down    = ไม่มีสัญญาณเลยทั้งสาขา (VPN หรือเน็ตสาขาหลุด หรือไฟดับ)
 */
export type SiteState = "ok" | "partial" | "down" | "unknown";

export type CameraStatus = { id: string; name: string; state: CameraState; since: string | null };

export type SiteStatus = {
  code: string;
  name: string;
  subnet: string;
  routerIp: string;
  state: SiteState;
  /** เวลาที่เริ่มอยู่ในสถานะปัจจุบัน */
  since: string | null;
  /** จำนวนกล้องที่เฝ้าสถานะได้ / ที่มีสัญญาณ */
  total: number;
  online: number;
  cameras: CameraStatus[];
};

export type StatusSnapshot = {
  mode: "mock" | "live";
  /** ตั้งค่า GATEWAY_METRICS_URL แล้วหรือยัง (โหมด live) */
  configured: boolean;
  /** เว็บติดต่อเครื่องบันทึกได้หรือไม่ ถ้าไม่ได้ สถานะด้านล่างคือค่าล่าสุดที่ทราบ */
  gatewayOk: boolean;
  checkedAt: string;
  sites: SiteStatus[];
  totals: { sites: number; ok: number; partial: number; down: number; unknown: number; cameras: number; online: number; offline: number };
};

export const SITE_STATE_LABELS: Record<SiteState, string> = {
  ok: "ปกติ",
  partial: "บางกล้องไม่มีสัญญาณ",
  down: "ติดต่อไม่ได้ทั้งสาขา",
  unknown: "ยังไม่มีข้อมูล",
};

export const CAMERA_STATE_LABELS: Record<CameraState, string> = {
  online: "ออนไลน์",
  offline: "ออฟไลน์",
  unknown: "ไม่ทราบ",
};

/** "3 ชม. 20 นาที" จากเวลาที่ผ่านไป */
export function formatDuration(ms: number): string {
  const minutes = Math.max(0, Math.floor(ms / 60_000));
  if (minutes < 1) return "ไม่ถึง 1 นาที";
  const d = Math.floor(minutes / 1440);
  const h = Math.floor((minutes % 1440) / 60);
  const m = minutes % 60;
  if (d > 0) return `${d} วัน${h ? ` ${h} ชม.` : ""}`;
  if (h > 0) return `${h} ชม.${m ? ` ${m} นาที` : ""}`;
  return `${m} นาที`;
}

/** id กล้อง → สถานะ */
export function cameraStates(snapshot: StatusSnapshot): Map<string, CameraState> {
  return new Map(snapshot.sites.flatMap((s) => s.cameras.map((c) => [c.id, c.state] as const)));
}
