/** ชนิดข้อมูลผู้ใช้ที่ใช้ร่วมกันทั้งฝั่ง server และ client (ห้ามมี import ของ node:* ในไฟล์นี้) */

export type Role = "admin" | "viewer";
export const ROLE_LABELS: Record<Role, string> = { admin: "ผู้ดูแล", viewer: "ผู้ดู" };

/** ข้อมูลผู้ใช้ที่ส่งให้หน้าเว็บได้ (ไม่มี hash รหัสผ่าน); source "env" = บัญชีที่ตั้งจากไฟล์ .env */
export type PublicUser = { username: string; role: Role; createdAt: string | null; source: "store" | "env" };
