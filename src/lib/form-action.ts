import "server-only";
import { refresh } from "next/cache";
import { getCurrentUser } from "./auth";
import { UserError } from "./users";

/**
 * ตัวช่วยของ server action ในหน้า "ตั้งค่า"
 * (อยู่นอกไฟล์ "use server" เพราะทุก export ในไฟล์นั้นจะกลายเป็น endpoint ที่เรียกจาก browser ได้)
 */

export type FormState = { error?: string; ok?: string };

export const field = (formData: FormData, name: string) => String(formData.get(name) ?? "");

/** ทุก action ต้องตรวจสิทธิ์เองทุกครั้ง เพราะ server action ถูกเรียกตรงจาก browser ได้โดยไม่ผ่านหน้าเว็บ */
export async function requireAdmin() {
  const user = await getCurrentUser();
  if (!user) throw new UserError("กรุณาเข้าสู่ระบบใหม่");
  if (user.role !== "admin") throw new UserError("เฉพาะผู้ดูแลเท่านั้น");
  return user;
}

/** รันงานของ action: สำเร็จ → โหลดข้อมูลหน้าใหม่, ข้อผิดพลาดที่แสดงผู้ใช้ได้ → คืนเป็นข้อความ */
export async function runAction(work: () => Promise<string>): Promise<FormState> {
  try {
    const ok = await work();
    refresh();
    return { ok };
  } catch (err) {
    if (err instanceof UserError) return { error: err.message };
    throw err;
  }
}
