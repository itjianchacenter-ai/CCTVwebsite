"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { setSessionCookie } from "@/lib/auth";
import { SESSION_COOKIE } from "@/lib/session";
import { UserError, authenticate, createUser, needsSetup, normalizeUsername, type Account } from "@/lib/users";

export type LoginState = { error?: string; username?: string };

/* ---------- กันเดารหัสผ่าน: จำกัดจำนวนครั้งที่ผิดต่อ IP + ชื่อผู้ใช้ (เก็บในหน่วยความจำ) ---------- */

const MAX_FAILURES = 8;
const LOCK_MS = 10 * 60 * 1000;
const failures = new Map<string, { count: number; until: number }>();

async function throttleKey(username: string): Promise<string> {
  // ค่าท้ายสุดของ X-Forwarded-For คือค่าที่ reverse proxy ของเราเติมเอง (ผู้ใช้ปลอมไม่ได้)
  const forwarded = (await headers()).get("x-forwarded-for") ?? "";
  const ip = forwarded.split(",").pop()?.trim() || "local";
  return `${ip}|${normalizeUsername(username)}`;
}

function isLocked(key: string): boolean {
  const entry = failures.get(key);
  if (!entry) return false;
  if (entry.until < Date.now()) {
    failures.delete(key);
    return false;
  }
  return entry.count >= MAX_FAILURES;
}

function recordFailure(key: string): void {
  const now = Date.now();
  if (failures.size > 5000) {
    for (const [k, v] of failures) if (v.until < now) failures.delete(k);
  }
  const entry = failures.get(key);
  failures.set(key, { count: (entry && entry.until >= now ? entry.count : 0) + 1, until: now + LOCK_MS });
}

/* ---------- actions ---------- */

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const username = String(formData.get("username") ?? "");
  const password = String(formData.get("password") ?? "");

  if (needsSetup()) redirect("/setup");

  const key = await throttleKey(username);
  if (isLocked(key)) return { error: "ใส่รหัสผ่านผิดหลายครั้งเกินไป กรุณารอ 10 นาทีแล้วลองใหม่", username };

  const account = await authenticate(username, password);
  if (!account) {
    recordFailure(key);
    return { error: "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง", username };
  }
  failures.delete(key);

  await setSessionCookie(account);
  redirect("/");
}

/** สร้างผู้ดูแลคนแรก: ใช้ได้เฉพาะตอนที่ยังไม่มีบัญชีใดเลย */
export async function setupAdmin(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const username = String(formData.get("username") ?? "");
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  if (!needsSetup()) redirect("/login");
  if (password !== confirm) return { error: "รหัสผ่านทั้งสองช่องไม่ตรงกัน", username };

  let account: Account;
  try {
    account = await createUser(username, password, "admin", { onlyIfNoAccounts: true });
  } catch (err) {
    if (err instanceof UserError) return { error: err.message, username };
    throw err;
  }
  await setSessionCookie(account);
  redirect("/");
}

export async function logout() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
  redirect("/login");
}
