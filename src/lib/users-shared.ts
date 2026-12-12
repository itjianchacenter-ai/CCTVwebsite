/** ชนิดข้อมูลผู้ใช้ที่ใช้ร่วมกันทั้งฝั่ง server และ client (ห้ามมี import ของ node:* ในไฟล์นี้) */

/**
 * admin   = จัดการผู้ใช้ได้
 * viewer  = ดูกล้องสด/ย้อนหลัง
 * monitor = เหมือน viewer แต่ใช้กับจอที่เปิดค้างตลอด: login ค้างได้นานและต่ออายุเอง (ดู SESSION_MAX_AGE)
 */
export const ROLES = ["admin", "viewer", "monitor"] as const;
export type Role = (typeof ROLES)[number];
export const ROLE_LABELS: Record<Role, string> = { admin: "ผู้ดูแล", viewer: "ผู้ดู", monitor: "จอมอนิเตอร์" };

export function isRole(value: unknown): value is Role {
  return (ROLES as readonly unknown[]).includes(value);
}

/** ข้อมูลผู้ใช้ที่ส่งให้หน้าเว็บได้ (ไม่มี hash รหัสผ่าน); source "env" = บัญชีที่ตั้งจากไฟล์ .env */
export type PublicUser = { username: string; role: Role; createdAt: string | null; source: "store" | "env" };
