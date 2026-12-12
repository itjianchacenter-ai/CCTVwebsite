import { createHmac } from "node:crypto";
import { resolveAccount, safeEqual, sessionSecret, type Account, type Role } from "./users";

export const SESSION_COOKIE = "cctv_session";

const HOUR = 60 * 60;
const DAY = 24 * HOUR;

/** อายุ session (วินาที) ตามสิทธิ์: จอมอนิเตอร์อยู่ได้นาน เพราะไม่มีคนคอย login ให้ */
export const SESSION_MAX_AGE: Record<Role, number> = { admin: 12 * HOUR, viewer: 12 * HOUR, monitor: 30 * DAY };

/**
 * สิทธิ์ที่ต่ออายุ session ให้เองระหว่างใช้งาน (proxy.ts ออก cookie ใหม่เมื่อ token เก่ากว่าค่านี้)
 * → จอที่เปิดค้างไม่มีวันหลุด จนกว่าจะปิดเครื่องนานเกินอายุ session หรือผู้ดูแลเปลี่ยนรหัส/ลบบัญชี
 */
const RENEW_AFTER: Partial<Record<Role, number>> = { monitor: DAY };

function sign(data: string): string {
  return createHmac("sha256", sessionSecret()).update(data).digest("base64url");
}

export type Session = { username: string; role: Role; exp: number; v: number };

/** ข้อมูลใน cookie: v = sessionVersion ของผู้ใช้ตอน login */
type Payload = { username: string; exp: number; v: number };

type TokenSubject = Pick<Account, "username" | "role" | "v">;

export function createSessionToken(account: TokenSubject): string {
  const data: Payload = {
    username: account.username,
    exp: Date.now() + SESSION_MAX_AGE[account.role] * 1000,
    v: account.v,
  };
  const payload = Buffer.from(JSON.stringify(data)).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

/**
 * cookie ใช้ Secure เสมอใน production ยกเว้นตั้ง SESSION_COOKIE_SECURE=false
 * (ใช้กับเว็บชุดในสำนักงานใหญ่ที่เปิดผ่าน http://IP ในเครือข่ายภายใน ซึ่ง browser จะไม่เก็บ cookie แบบ Secure)
 */
export function sessionCookieOptions(role: Role) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production" && process.env.SESSION_COOKIE_SECURE !== "false",
    path: "/",
    maxAge: SESSION_MAX_AGE[role],
  };
}

/** ถึงเวลาออก cookie ใหม่ให้ session นี้หรือยัง (เฉพาะสิทธิ์ที่ต่ออายุเอง) */
export function shouldRenew(session: Session): boolean {
  const renewAfter = RENEW_AFTER[session.role];
  if (renewAfter === undefined) return false;
  const issuedAt = session.exp - SESSION_MAX_AGE[session.role] * 1000;
  return Date.now() - issuedAt > renewAfter * 1000;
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
    return { username: account.username, role: account.role, exp: data.exp, v: account.v };
  } catch {
    return null;
  }
}
