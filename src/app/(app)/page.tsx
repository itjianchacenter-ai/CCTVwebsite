import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { CameraView } from "@/components/camera-view";
import { PageHeader, SeverityBadge, Skeleton, StatCard } from "@/components/page-header";
import { VpnCard } from "@/components/vpn-status";
import { listCameras, toPublicCamera } from "@/lib/cameras";
import { getRuntimeConfig } from "@/lib/config";
import { formatThaiDateTime, listEvents } from "@/lib/events";

export default function DashboardPage() {
  const cameras = listCameras();
  const online = cameras.filter((c) => c.status === "online").length;
  const recording = cameras.filter((c) => c.recording).length;

  return (
    <>
      <PageHeader title="ภาพรวม" description="สถานะกล้องและเหตุการณ์ล่าสุด" />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <VpnCard />
        <StatCard label="กล้องทั้งหมด" value={cameras.length} />
        <StatCard label="ออนไลน์" value={online} tone="good" hint={`ออฟไลน์ ${cameras.length - online} ตัว`} />
        <StatCard label="กำลังบันทึก" value={recording} />
        <Suspense fallback={<StatCard label="แจ้งเตือนวิกฤต" value="–" />}>
          <CriticalCount />
        </Suspense>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <section className="xl:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">กล้อง</h2>
            <Link href="/live" className="text-sm text-emerald-400 hover:underline">
              ดูสดทั้งหมด →
            </Link>
          </div>
          <Suspense fallback={<Skeleton className="h-72" />}>
            <DashboardCameras />
          </Suspense>
        </section>

        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">เหตุการณ์ล่าสุด</h2>
            <Link href="/events" className="text-sm text-emerald-400 hover:underline">
              ทั้งหมด →
            </Link>
          </div>
          <Suspense fallback={<Skeleton className="h-96" />}>
            <RecentEvents />
          </Suspense>
        </section>
      </div>
    </>
  );
}

async function DashboardCameras() {
  const { mode } = await getRuntimeConfig();
  return (
    <div className="grid grid-cols-2 gap-2 lg:grid-cols-3">
      {listCameras()
        .slice(0, 6)
        .map((c) => (
          // โหมด live ใช้ภาพย่อย (sub-stream) เพื่อประหยัด upload ของสาขา
          <CameraView key={c.id} camera={toPublicCamera(c)} live={mode === "live"} quality="sub" refreshMs={10_000} />
        ))}
    </div>
  );
}

async function CriticalCount() {
  await connection();
  const critical = listEvents().filter((e) => e.severity === "critical").length;
  return <StatCard label="แจ้งเตือนวิกฤต" value={critical} tone={critical ? "bad" : "default"} hint="ใน 24 ชม. ล่าสุด" />;
}

async function RecentEvents() {
  await connection();
  const events = listEvents().slice(0, 8);
  return (
    <ul className="divide-y divide-white/5 rounded-xl border border-white/10 bg-zinc-900">
      {events.map((e) => (
        <li key={e.id} className="flex items-start justify-between gap-3 px-4 py-3 text-sm">
          <div className="min-w-0">
            <p className="truncate">{e.message}</p>
            <p className="text-xs text-zinc-500">{formatThaiDateTime(e.at)}</p>
          </div>
          <SeverityBadge severity={e.severity} />
        </li>
      ))}
    </ul>
  );
}
