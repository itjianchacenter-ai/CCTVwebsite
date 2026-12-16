/** ชนิดข้อมูลการแจ้งเตือน ใช้ร่วมกันทั้ง server และ client (ห้าม import ของ node:* ในไฟล์นี้) */

export const CHANNELS = ["telegram", "line"] as const;
export type Channel = (typeof CHANNELS)[number];

export const CHANNEL_LABELS: Record<Channel, string> = { telegram: "Telegram", line: "LINE" };

/** รอให้หลุดนานเท่านี้ก่อนแจ้ง (นาที) */
export const DEFAULT_DELAY_MINUTES = 5;
export const MAX_DELAY_MINUTES = 120;

export type LastSend = { at: string; ok: boolean; error?: string };

/** ค่าที่ส่งให้หน้าตั้งค่า: ไม่มี token (บอกแค่ว่าตั้งไว้แล้วหรือยัง) */
export type NotifyView = {
  /** แจ้งบนหน้าเว็บ (การ์ดแจ้งเตือน + เสียง) ไม่ต้องต่อบริการภายนอก */
  web: boolean;
  delayMinutes: number;
  /** แจ้งเมื่อกลับมาเชื่อมต่อด้วย */
  recovery: boolean;
  /** แจ้งกล้องเดี่ยวที่ไม่มีสัญญาณด้วย (ไม่ใช่แค่ทั้งสาขา) */
  cameras: boolean;
  telegram: { enabled: boolean; hasToken: boolean; chatId: string };
  line: { enabled: boolean; hasToken: boolean; to: string };
  last: Partial<Record<Channel, LastSend>>;
  /** false = โหมด mock: ไม่มีการเฝ้าสถานะจริง จึงมีแต่ข้อความทดสอบ */
  monitoring: boolean;
};

export type TelegramChat = { id: string; label: string };

/** รายการที่หลุดอยู่ตอนนี้ (พ้นเวลารอแล้ว) สำหรับการ์ดแจ้งเตือนบนหน้าเว็บ */
export type WebAlert = { key: string; kind: "site" | "camera" | "gateway"; name: string; siteCode?: string; since: string };

export type AlertsResponse = {
  /** ผู้ดูแลเปิด "แจ้งบนหน้าเว็บ" ไว้หรือไม่ */
  enabled: boolean;
  /** แจ้งตอนกลับมาเชื่อมต่อด้วยหรือไม่ */
  recovery: boolean;
  /** true = ข้อมูลตัวอย่างของโหมดจำลอง */
  sample: boolean;
  alerts: WebAlert[];
};
