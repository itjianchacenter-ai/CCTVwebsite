"use client";

import { useActionState, useState } from "react";
import { addUser, changeMyPassword, removeUser, resetUserPassword } from "@/app/actions/users";
import type { FormState } from "@/lib/form-action";
import { ROLE_LABELS, type PublicUser } from "@/lib/users-shared";

const INPUT = "w-full rounded-md border border-white/10 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-emerald-500";
const PRIMARY = "rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium hover:bg-emerald-500 disabled:opacity-50";
const GHOST = "rounded-md border border-white/10 px-3 py-1.5 text-xs hover:bg-white/5 disabled:opacity-50";

function Message({ state }: { state: FormState }) {
  if (state.error) return <p role="alert" className="text-sm text-red-400">{state.error}</p>;
  if (state.ok) return <p role="status" className="text-sm text-emerald-400">{state.ok}</p>;
  return null;
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-sm text-zinc-300">
      {label}
      {children}
      {hint && <span className="text-xs text-zinc-500">{hint}</span>}
    </label>
  );
}

function PasswordPair({ label = "รหัสผ่าน" }: { label?: string }) {
  return (
    <>
      <Field label={label} hint="อย่างน้อย 8 ตัวอักษร">
        <input name="password" type="password" required minLength={8} autoComplete="new-password" className={INPUT} />
      </Field>
      <Field label={`${label}อีกครั้ง`}>
        <input name="confirm" type="password" required minLength={8} autoComplete="new-password" className={INPUT} />
      </Field>
    </>
  );
}

/** เปลี่ยนรหัสผ่านของตัวเอง */
export function ChangePasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(changeMyPassword, {});
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-3">
      <Field label="รหัสผ่านเดิม">
        <input name="current" type="password" required autoComplete="current-password" className={INPUT} />
      </Field>
      <PasswordPair label="รหัสผ่านใหม่" />
      <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
        <button disabled={pending} className={PRIMARY}>
          {pending ? "กำลังบันทึก…" : "เปลี่ยนรหัสผ่าน"}
        </button>
        <Message state={state} />
      </div>
    </form>
  );
}

/** เพิ่มผู้ใช้ใหม่ (เฉพาะผู้ดูแล) */
export function AddUserForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(addUser, {});
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <Field label="ชื่อผู้ใช้" hint="a–z, 0–9, จุด, ขีด ยาว 3–32 ตัว">
        <input name="username" required autoComplete="off" autoCapitalize="none" className={INPUT} />
      </Field>
      <Field label="สิทธิ์">
        <select name="role" defaultValue="viewer" className={INPUT}>
          <option value="viewer">{ROLE_LABELS.viewer}</option>
          <option value="monitor">{ROLE_LABELS.monitor}</option>
          <option value="admin">{ROLE_LABELS.admin}</option>
        </select>
      </Field>
      <PasswordPair />
      <ul className="space-y-1 text-xs text-zinc-500 sm:col-span-2">
        <li>{ROLE_LABELS.viewer}: ดูกล้องสดและย้อนหลัง ต้อง login ใหม่ทุก 12 ชั่วโมง</li>
        <li>{ROLE_LABELS.monitor}: สำหรับจอที่เปิดค้างตลอด ดูได้เหมือนผู้ดู แต่ login ครั้งเดียวอยู่ได้ตลอดที่ยังเปิดใช้งาน</li>
        <li>{ROLE_LABELS.admin}: จัดการผู้ใช้ได้ด้วย</li>
      </ul>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button disabled={pending} className={PRIMARY}>
          {pending ? "กำลังเพิ่ม…" : "เพิ่มผู้ใช้"}
        </button>
        <Message state={state} />
      </div>
    </form>
  );
}

/** แถวผู้ใช้ 1 คน: ตั้งรหัสผ่านใหม่ / ลบ (กดยืนยันอีกครั้งก่อนลบ) */
export function UserRow({ user, isSelf }: { user: PublicUser; isSelf: boolean }) {
  const [mode, setMode] = useState<"idle" | "reset" | "delete">("idle");
  const [resetState, resetAction, resetPending] = useActionState<FormState, FormData>(resetUserPassword, {});
  const [removeState, removeAction, removePending] = useActionState<FormState, FormData>(removeUser, {});
  const canDelete = !isSelf && user.source === "store";

  return (
    <li className="px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-mono text-sm">
            {user.username}
            {isSelf && <span className="ml-2 font-sans text-xs text-zinc-500">(คุณ)</span>}
          </p>
          <p className="mt-0.5 text-xs text-zinc-500">
            {ROLE_LABELS[user.role]}
            {user.source === "env" && " · ตั้งจากไฟล์ .env"}
          </p>
        </div>
        <div className="flex gap-2">
          {!isSelf && (
            <button type="button" className={GHOST} onClick={() => setMode(mode === "reset" ? "idle" : "reset")}>
              ตั้งรหัสผ่านใหม่
            </button>
          )}
          {canDelete && (
            <button
              type="button"
              className={`${GHOST} text-red-300`}
              onClick={() => setMode(mode === "delete" ? "idle" : "delete")}
            >
              ลบ
            </button>
          )}
        </div>
      </div>

      {mode === "reset" && (
        <form action={resetAction} className="mt-3 grid gap-3 rounded-lg bg-zinc-950/60 p-3 sm:grid-cols-2">
          <input type="hidden" name="username" value={user.username} />
          <PasswordPair label="รหัสผ่านใหม่" />
          <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
            <button disabled={resetPending} className={PRIMARY}>
              {resetPending ? "กำลังบันทึก…" : `ตั้งรหัสผ่านใหม่ให้ ${user.username}`}
            </button>
            <button type="button" className={GHOST} onClick={() => setMode("idle")}>
              ปิด
            </button>
            <Message state={resetState} />
          </div>
        </form>
      )}

      {mode === "delete" && (
        <form action={removeAction} className="mt-3 flex flex-wrap items-center gap-3 rounded-lg bg-red-500/10 p-3 text-sm">
          <input type="hidden" name="username" value={user.username} />
          <span>ลบผู้ใช้ {user.username} ใช่ไหม? ผู้ใช้นี้จะเข้าระบบไม่ได้อีก</span>
          <button disabled={removePending} className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium hover:bg-red-500 disabled:opacity-50">
            {removePending ? "กำลังลบ…" : "ยืนยันลบ"}
          </button>
          <button type="button" className={GHOST} onClick={() => setMode("idle")}>
            ยกเลิก
          </button>
          <Message state={removeState} />
        </form>
      )}
    </li>
  );
}
