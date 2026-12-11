import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader, Skeleton } from "@/components/page-header";
import { VpnCard } from "@/components/vpn-status";
import { listCameras } from "@/lib/cameras";
import { getRuntimeConfig } from "@/lib/config";

export const metadata: Metadata = { title: "ตั้งค่า" };

async function ConfigTable() {
  const { mode, gatewayUrl, playbackUrl } = await getRuntimeConfig();
  const rows: [string, string][] = [
    ["โหมด (CCTV_MODE)", mode === "live" ? "live: ดึงภาพจริงผ่าน VPN" : "mock: ภาพจำลอง"],
    ["Stream gateway (STREAM_GATEWAY_URL)", gatewayUrl ?? "ยังไม่ได้ตั้งค่า"],
    ["Playback server (PLAYBACK_URL)", playbackUrl ?? "ยังไม่ได้ตั้งค่า"],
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

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="ตั้งค่า" description="ค่าระบบอ่านจากไฟล์ .env.local (แก้แล้วต้อง restart server)" />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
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
