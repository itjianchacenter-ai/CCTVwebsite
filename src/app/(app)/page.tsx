import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { CameraView } from "@/components/camera-view";
import { PageHeader, SeverityBadge, Skeleton, StatCard } from "@/components/page-header";
import { VpnCard } from "@/components/vpn-status";
import { listCameras, toPublicCamera } from "@/lib/cameras";
import { getRuntimeConfig } from "@/lib/config";
import { formatThaiDateTime } from "@/lib/events";
import { getStatus, listEvents } from "@/lib/monitor";
import { cameraStates } from "@/lib/status-shared";

const DAY_MS = 24 * 60 * 60 * 1000;

export default function DashboardPage() {
  return (
    <>
      <PageHeader title="ภาพรวม" description="สถานะกล้องและเหตุการณ์ล่าสุด" />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <VpnCard />
        <Suspense
          fallback={
            <>
              <StatCard label="สาขาปกติ" value="–" />
              <StatCard label="กล้องออนไลน์" value="–" />
              <StatCard label="กำลังบันทึก" value="–" />
              <StatCard label="แจ้งเตือนวิกฤต" value="–" />
            </>
          }
        >
          <Stats />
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

async function Stats() {
  await connection();
  const { totals } = await getStatus();
  const recording = listCameras().filter((c) => c.recording).length;
  const critical = listEvents({ withinMs: DAY_MS }).filter((e) => e.severity === "critical").length;
  return (
    <>
      <Link href="/branches" className="contents">
        <StatCard
          label="สาขาปกติ"
          value={`${totals.ok}/${totals.sites}`}
          tone={totals.down ? "bad" : "good"}
          hint={totals.down ? `ติดต่อไม่ได้ ${totals.down} สาขา` : totals.partial ? `มีกล้องหลุด ${totals.partial} สาขา` : "ดูสถานะสาขา →"}
        />
      </Link>
      <StatCard label="กล้องออนไลน์" value={`${totals.online}/${totals.cameras}`} tone="good" hint={`ออฟไลน์ ${totals.offline} ตัว`} />
      <StatCard label="ตั้งให้บันทึก" value={recording} hint="กล้องที่อัดภาพที่ส่วนกลาง" />
      <StatCard label="แจ้งเตือนวิกฤต" value={critical} tone={critical ? "bad" : "default"} hint="ใน 24 ชม. ล่าสุด" />
    </>
  );
}

async function DashboardCameras() {
  const { mode } = await getRuntimeConfig();
  const states = cameraStates(await getStatus());
  return (
    <div className="grid grid-cols-2 gap-2 lg:grid-cols-3">
      {listCameras()
        .slice(0, 6)
        .map((c) => (
          // โหมด live ใช้ภาพย่อย (sub-stream) เพื่อประหยัด upload ของสาขา
          <CameraView key={c.id} camera={toPublicCamera(c, states.get(c.id))} live={mode === "live"} quality="sub" refreshMs={10_000} />
        ))}
    </div>
  );
}

async function RecentEvents() {
  await connection();
  const events = listEvents({ limit: 8 });
  if (events.length === 0) {
    return <p className="rounded-xl border border-white/10 bg-zinc-900 px-4 py-8 text-center text-sm text-zinc-500">ยังไม่มีเหตุการณ์</p>;
  }
  return (
    <ul className="divide-y divide-white/5 rounded-xl border border-white/10 bg-zinc-900">
      {events.map((e) => (
        <li key={e.id} className="flex items-start justify-between gap-3 px-4 py-3 text-sm">
          <div className="min-w-0">
            <p>{e.message}</p>
            <p className="text-xs text-zinc-500">{formatThaiDateTime(e.at)}</p>
          </div>
          <SeverityBadge severity={e.severity} />
        </li>
      ))}
    </ul>
  );
}
