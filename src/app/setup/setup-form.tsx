"use client";

import { useActionState } from "react";
import { setupAdmin, type LoginState } from "@/app/actions/auth";

const INPUT = "rounded-md border border-white/10 bg-zinc-950 px-3 py-2 outline-none focus:border-emerald-500";

export function SetupForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(setupAdmin, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-sm">
        ชื่อผู้ใช้
        <input
          name="username"
          defaultValue={state.username ?? "admin"}
          required
          autoComplete="username"
          autoCapitalize="none"
          className={INPUT}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        รหัสผ่าน
        <input name="password" type="password" required minLength={8} autoComplete="new-password" className={INPUT} />
        <span className="text-xs text-zinc-500">อย่างน้อย 8 ตัวอักษร</span>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        รหัสผ่านอีกครั้ง
        <input name="confirm" type="password" required minLength={8} autoComplete="new-password" className={INPUT} />
      </label>
      {state.error && <p className="text-sm text-red-400">{state.error}</p>}
      <button
        disabled={pending}
        className="mt-2 rounded-md bg-emerald-600 px-4 py-2 font-medium hover:bg-emerald-500 disabled:opacity-50"
      >
        {pending ? "กำลังสร้างบัญชี…" : "สร้างบัญชีและเข้าสู่ระบบ"}
      </button>
    </form>
  );
}
