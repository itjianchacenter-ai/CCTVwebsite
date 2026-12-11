import "server-only";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "./session";

export async function getCurrentUser() {
  // ตรวจวันหมดอายุด้วย Date.now() → ต้องรอ request จริงก่อน (Cache Components)
  await connection();
  const cookieStore = await cookies();
  return verifySessionToken(cookieStore.get(SESSION_COOKIE)?.value);
}
