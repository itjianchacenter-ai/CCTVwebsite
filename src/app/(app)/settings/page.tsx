import type { Metadata } from "next";
import { Suspense } from "react";
import { NotifyForm } from "@/components/notify-admin";
import { PageHeader, Skeleton } from "@/components/page-header";
import { AddUserForm, ChangePasswordForm, UserRow } from "@/components/user-admin";
import { VpnCard } from "@/components/vpn-status";
import { getCurrentUser } from "@/lib/auth";
import { listCameras } from "@/lib/cameras";
import { getRuntimeConfig } from "@/lib/config";
import { getNotifyView } from "@/lib/notify";
import { listPublicUsers } from "@/lib/users";
import { ROLE_LABELS } from "@/lib/users-shared";

export const metadata: Metadata = { title: "ตั้งค่า" };

async function ConfigTable() {
  const { mode, gatewayUrl, playbackUrl, metricsUrl } = await getRuntimeConfig();
  const rows: [string, string][] = [
    ["โหมด (CCTV_MODE)", mode === "live" ? "live: ดึงภาพจริงผ่าน VPN" : "mock: ภาพจำลอง"],
    ["Stream gateway (STREAM_GATEWAY_URL)", gatewayUrl ?? "ยังไม่ได้ตั้งค่า"],
    ["Playback server (PLAYBACK_URL)", playbackUrl ?? "ยังไม่ได้ตั้งค่า"],
    ["สถานะกล้อง (GATEWAY_METRICS_URL)", metricsUrl ?? "ยังไม่ได้ตั้งค่า"],
    ["จำนวนกล้องในคอนฟิก", String(listCameras().length)],
  ];

  return (
    <dl className="divide-y divide-white/5 rounded-xl border border-white/10 bg-zinc-900 text-sm">
      {rows.map(([k, v]) => (
        <div key={k} className="flex flex-wrap justify-between gap-2 px-4 py-3">
          <dt className="text-zinc-400">{k}</dt>
          <dd className="font-mono text-xs">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

const CARD = "rounded-xl border border-white/10 bg-zinc-900 p-5";

/** บัญชีของฉัน + (เฉพาะผู้ดูแล) รายชื่อผู้ใช้ทั้งหมด */
async function Accounts() {
  const me = await getCurrentUser();
  if (!me) return null;
  const users = me.role === "admin" ? listPublicUsers() : [];

  return (
    <>
      <section className={CARD}>
        <h2 className="text-base font-semibold">บัญชีของฉัน</h2>
        <p className="mb-4 mt-1 text-sm text-zinc-400">
          เข้าระบบด้วยชื่อ <span className="font-mono text-zinc-200">{me.username}</span> · สิทธิ์ {ROLE_LABELS[me.role]}
        </p>
        <ChangePasswordForm />
      </section>

      {me.role === "admin" && (
        <section className={`${CARD} mt-6`}>
          <h2 className="text-base font-semibold">ผู้ใช้</h2>
          <p className="mb-4 mt-1 text-sm text-zinc-400">ทั้งหมด {users.length} บัญชี</p>
          <ul className="mb-6 divide-y divide-white/5 rounded-lg border border-white/10">
            {users.map((u) => (
              <UserRow key={u.username} user={u} isSelf={u.username === me.username} />
            ))}
          </ul>
          <h3 className="mb-3 text-sm font-semibold">เพิ่มผู้ใช้</h3>
          <AddUserForm />
        </section>
      )}

      {me.role === "admin" && (
        <section id="notify" className={`${CARD} mt-6`}>
          <h2 className="text-base font-semibold">แจ้งเตือนเมื่อสาขาหลุด</h2>
          <p className="mb-4 mt-1 text-sm text-zinc-400">
            แจ้งเมื่อสาขาติดต่อไม่ได้ทั้งสาขา หรือเว็บติดต่อเครื่องบันทึกไม่ได้ หลายสาขาหลุดพร้อมกันจะรวมเป็นรายการเดียว
          </p>
          <NotifyForm initial={getNotifyView()} />
        </section>
      )}
    </>
  );
}

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="ตั้งค่า" description="บัญชีผู้ใช้ รหัสผ่าน การแจ้งเตือน และค่าการเชื่อมต่อของระบบ" />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Suspense fallback={<Skeleton className="h-48" />}>
            <Accounts />
          </Suspense>

          <h2 className="mb-2 mt-8 text-base font-semibold">ค่าระบบ</h2>
          <p className="mb-3 text-sm text-zinc-400">อ่านจากไฟล์ .env.local (แก้แล้วต้อง restart server)</p>
          <Suspense fallback={<Skeleton className="h-36" />}>
            <ConfigTable />
          </Suspense>

          <section className="mt-6 rounded-xl border border-white/10 bg-zinc-900 p-5 text-sm leading-relaxed text-zinc-300">
            <h2 className="mb-2 text-base font-semibold text-white">การเชื่อมต่อผ่าน VPN</h2>
            <ol className="list-decimal space-y-1 pl-5">
              <li>ให้เครื่อง server ที่รันเว็บนี้ต่อ VPN เข้าเครือข่ายกล้องไว้ตลอด (เช่น WireGuard / OpenVPN / site-to-site)</li>
              <li>ติดตั้ง MediaMTX (สร้าง config ด้วย npm run gen:cameras) เพื่อดึง RTSP จากกล้อง Tapo แล้วแปลงเป็น HLS</li>
              <li>ตั้ง <code className="font-mono">CCTV_MODE=live</code>, <code className="font-mono">STREAM_GATEWAY_URL</code> และ <code className="font-mono">PLAYBACK_URL</code> ใน .env.local</li>
              <li>ผู้ใช้เปิดเว็บได้จากที่ไหนก็ได้: browser ไม่ต้องต่อ VPN เพราะ server เป็นตัวส่งภาพต่อให้</li>
            </ol>
          </section>
        </div>
        <VpnCard />
      </div>
    </>
  );
}
