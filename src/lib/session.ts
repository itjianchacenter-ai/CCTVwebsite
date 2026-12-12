import { createHmac } from "node:crypto";
import { resolveAccount, safeEqual, sessionSecret, type Account, type Role } from "./users";

export const SESSION_COOKIE = "cctv_session";
export const SESSION_MAX_AGE = 60 * 60 * 12; // 12 ชั่วโมง

function sign(data: string): string {
  return createHmac("sha256", sessionSecret()).update(data).digest("base64url");
}

export type Session = { username: string; role: Role; exp: number };

/** ข้อมูลใน cookie: v = sessionVersion ของผู้ใช้ตอน login */
type Payload = { username: string; exp: number; v: number };

export function createSessionToken(account: Pick<Account, "username" | "v">): string {
  const data: Payload = { username: account.username, exp: Date.now() + SESSION_MAX_AGE * 1000, v: account.v };
  const payload = Buffer.from(JSON.stringify(data)).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

/**
 * ตรวจลายเซ็น + วันหมดอายุ แล้วเช็กกับบัญชีปัจจุบัน
 * ผู้ใช้ที่ถูกลบ หรือเปลี่ยนรหัสผ่านไปแล้ว session เก่าจะใช้ไม่ได้ทันที
 */
export function verifySessionToken(token: string | undefined): Session | null {
  if (!token) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature || !safeEqual(signature, sign(payload))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString()) as Payload;
    if (typeof data.username !== "string" || typeof data.exp !== "number" || data.exp < Date.now()) return null;
    const account = resolveAccount(data.username);
    if (!account || account.v !== data.v) return null;
    return { username: account.username, role: account.role, exp: data.exp };
  } catch {
    return null;
  }
}
