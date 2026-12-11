import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "cctv_session";
export const SESSION_MAX_AGE = 60 * 60 * 12; // 12 ชั่วโมง

const isProd = process.env.NODE_ENV === "production";

function getSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (secret) return secret;
  if (isProd) throw new Error("ต้องตั้งค่า SESSION_SECRET ใน production");
  return "dev-only-insecure-secret";
}

function sign(data: string): string {
  return createHmac("sha256", getSecret()).update(data).digest("base64url");
}

/** เทียบ string แบบ constant-time (ใช้ hash ให้ความยาวเท่ากันเสมอ) */
export function safeEqual(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export type Session = { username: string; exp: number };

export function createSessionToken(username: string): string {
  const session: Session = { username, exp: Date.now() + SESSION_MAX_AGE * 1000 };
  const payload = Buffer.from(JSON.stringify(session)).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(token: string | undefined): Session | null {
  if (!token) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature || !safeEqual(signature, sign(payload))) return null;
  try {
    const session = JSON.parse(Buffer.from(payload, "base64url").toString()) as Session;
    if (typeof session.username !== "string" || session.exp < Date.now()) return null;
    return session;
  } catch {
    return null;
  }
}

/** บัญชีผู้ดูแล: ใน dev ถ้าไม่ได้ตั้งค่าจะใช้ admin / admin */
export function getAdminCredentials(): { username: string; password: string } | null {
  const username = process.env.ADMIN_USERNAME ?? (isProd ? undefined : "admin");
  const password = process.env.ADMIN_PASSWORD ?? (isProd ? undefined : "admin");
  if (!username || !password) return null;
  return { username, password };
}
