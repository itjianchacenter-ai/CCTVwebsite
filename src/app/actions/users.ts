"use server";

import { getCurrentUser, setSessionCookie } from "@/lib/auth";
import { field, requireAdmin, runAction as run, type FormState } from "@/lib/form-action";
import { UserError, authenticate, createUser, deleteUser, setPassword } from "@/lib/users";
import { isRole } from "@/lib/users-shared";

/** จัดการบัญชีผู้ใช้จากหน้า "ตั้งค่า" (ทุก action ตรวจสิทธิ์เองทุกครั้ง ดู src/lib/form-action.ts) */

/** เปลี่ยนรหัสผ่านของตัวเอง (ต้องใส่รหัสเดิม) */
export async function changeMyPassword(_prev: FormState, formData: FormData): Promise<FormState> {
  return run(async () => {
    const user = await getCurrentUser();
    if (!user) throw new UserError("กรุณาเข้าสู่ระบบใหม่");
    const next = field(formData, "password");
    if (next !== field(formData, "confirm")) throw new UserError("รหัสผ่านใหม่ทั้งสองช่องไม่ตรงกัน");
    if (!(await authenticate(user.username, field(formData, "current")))) throw new UserError("รหัสผ่านเดิมไม่ถูกต้อง");

    // session เก่าทุกเครื่องจะหลุด ส่วนเครื่องนี้ออก cookie ใหม่ให้ใช้ต่อได้เลย
    await setSessionCookie(await setPassword(user.username, next));
    return "เปลี่ยนรหัสผ่านแล้ว";
  });
}

export async function addUser(_prev: FormState, formData: FormData): Promise<FormState> {
  return run(async () => {
    await requireAdmin();
    const password = field(formData, "password");
    if (password !== field(formData, "confirm")) throw new UserError("รหัสผ่านทั้งสองช่องไม่ตรงกัน");
    const role = field(formData, "role");
    if (!isRole(role)) throw new UserError("สิทธิ์ไม่ถูกต้อง");
    const created = await createUser(field(formData, "username"), password, role);
    return `เพิ่มผู้ใช้ ${created.username} แล้ว`;
  });
}

/** ผู้ดูแลตั้งรหัสผ่านใหม่ให้ผู้ใช้อื่น (ผู้ใช้นั้นจะต้อง login ใหม่) */
export async function resetUserPassword(_prev: FormState, formData: FormData): Promise<FormState> {
  return run(async () => {
    const admin = await requireAdmin();
    const username = field(formData, "username");
    const password = field(formData, "password");
    if (password !== field(formData, "confirm")) throw new UserError("รหัสผ่านทั้งสองช่องไม่ตรงกัน");
    const updated = await setPassword(username, password);
    if (updated.username === admin.username) await setSessionCookie(updated);
    return `ตั้งรหัสผ่านใหม่ให้ ${updated.username} แล้ว`;
  });
}

export async function removeUser(_prev: FormState, formData: FormData): Promise<FormState> {
  return run(async () => {
    const admin = await requireAdmin();
    const username = field(formData, "username");
    deleteUser(username, admin.username);
    return `ลบผู้ใช้ ${username} แล้ว`;
  });
}
