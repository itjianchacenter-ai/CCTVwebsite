import type { Metadata } from "next";
import { SetupForm } from "./setup-form";

export const metadata: Metadata = { title: "ตั้งค่าครั้งแรก" };

/** หน้านี้เปิดได้เฉพาะตอนที่ยังไม่มีบัญชีใดเลย (proxy.ts จะพาไป /login เมื่อมีบัญชีแล้ว) */
export default function SetupPage() {
  return (
    <main className="grid min-h-screen place-items-center p-6">
      <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-zinc-900 p-8 shadow-2xl">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-xl bg-emerald-500/15 text-2xl text-emerald-400">
            ◉
          </div>
          <h1 className="text-xl font-semibold">ตั้งค่าครั้งแรก</h1>
          <p className="mt-1 text-sm text-zinc-400">สร้างบัญชีผู้ดูแลระบบของ Jiancha CCTV</p>
        </div>
        <SetupForm />
      </div>
    </main>
  );
}
