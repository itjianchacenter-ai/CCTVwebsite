import "server-only";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { SESSION_COOKIE, SESSION_MAX_AGE, createSessionToken, verifySessionToken } from "./session";
import type { Account } from "./users";

export async function getCurrentUser() {
  // ตรวจวันหมดอายุด้วย Date.now() → ต้องรอ request จริงก่อน (Cache Components)
  await connection();
  const cookieStore = await cookies();
  return verifySessionToken(cookieStore.get(SESSION_COOKIE)?.value);
}

/**
 * ออก session cookie ให้บัญชีที่ตรวจรหัสผ่านแล้ว
 * (ต้องอยู่นอกไฟล์ "use server" เพราะทุก export ในไฟล์นั้นจะกลายเป็น endpoint ที่เรียกจาก browser ได้)
 */
export async function setSessionCookie(account: Pick<Account, "username" | "v">): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, createSessionToken(account), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}
