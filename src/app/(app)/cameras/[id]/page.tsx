import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { CameraView } from "@/components/camera-view";
import { PageHeader, SeverityBadge, Skeleton, StatusBadge } from "@/components/page-header";
import { getCamera, listCameras, toPublicCamera, type Camera } from "@/lib/cameras";
import { getRuntimeConfig } from "@/lib/config";
import { EVENT_LABELS, formatThaiDateTime } from "@/lib/events";
import { getStatus, listEvents } from "@/lib/monitor";
import { cameraStates } from "@/lib/status-shared";

export function generateStaticParams() {
  return listCameras().map((c) => ({ id: c.id }));
}

export async function generateMetadata({ params }: PageProps<"/cameras/[id]">) {
  const { id } = await params;
  return { title: getCamera(id)?.name ?? "ไม่พบกล้อง" };
}

export default async function CameraDetailPage({ params }: PageProps<"/cameras/[id]">) {
  const { id } = await params;
  const camera = getCamera(id);
  if (!camera) notFound();

  const info: [string, React.ReactNode][] = [
    [
      "สถานะ",
      <Suspense key="s" fallback={<span className="text-xs text-zinc-500">…</span>}>
        <LiveStatus cameraId={camera.id} />
      </Suspense>,
    ],
    ["สถานที่", camera.site],
    ["ตำแหน่ง", camera.location],
    ["IP (VPN)", <span key="ip" className="font-mono text-xs">{camera.ip}</span>],
    ["รุ่น", camera.model],
    ["ความละเอียด", camera.resolution],
    ["Stream path", <span key="sp" className="font-mono text-xs">{camera.streamPath}</span>],
    ["บันทึกที่ server กลาง", camera.recordQuality === "main" ? "2K (stream1)" : camera.recordQuality === "sub" ? "720p (stream2)" : "ปิด"],
  ];

  return (
    <>
      <PageHeader title={camera.name} description={`${camera.site} · ${camera.location}`}>
        <div className="flex gap-2 text-sm">
          <Link href={`/playback?camera=${camera.id}`} className="rounded-md border border-white/10 px-3 py-1.5 hover:bg-white/5">
            ดูย้อนหลัง
          </Link>
          <Link href="/cameras" className="rounded-md border border-white/10 px-3 py-1.5 hover:bg-white/5">
            ← กลับ
          </Link>
        </div>
      </PageHeader>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <Suspense fallback={<Skeleton className="aspect-video" />}>
            <CameraPlayer camera={camera} />
          </Suspense>
        </div>
        <div className="flex flex-col gap-6">
          <dl className="divide-y divide-white/5 rounded-xl border border-white/10 bg-zinc-900 text-sm">
            {info.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 px-4 py-2.5">
                <dt className="text-zinc-400">{label}</dt>
                <dd className="text-right">{value}</dd>
              </div>
            ))}
          </dl>
          <section>
            <h2 className="mb-2 font-semibold">เหตุการณ์ของกล้องนี้</h2>
            <Suspense fallback={<Skeleton className="h-48" />}>
              <CameraEvents cameraId={camera.id} />
            </Suspense>
          </section>
        </div>
      </div>
    </>
  );
}

async function LiveStatus({ cameraId }: { cameraId: string }) {
  await connection();
  return <StatusBadge state={cameraStates(await getStatus()).get(cameraId) ?? "unknown"} />;
}

async function CameraPlayer({ camera }: { camera: Camera }) {
  const { mode } = await getRuntimeConfig();
  const state = cameraStates(await getStatus()).get(camera.id);
  return <CameraView camera={toPublicCamera(camera, state)} live={mode === "live"} quality="main" refreshMs={1000} controls linkToDetail={false} />;
}

async function CameraEvents({ cameraId }: { cameraId: string }) {
  await connection();
  const events = listEvents({ cameraId, limit: 6 });
  if (events.length === 0) return <p className="text-sm text-zinc-500">ไม่มีเหตุการณ์</p>;
  return (
    <ul className="divide-y divide-white/5 rounded-xl border border-white/10 bg-zinc-900 text-sm">
      {events.map((e) => (
        <li key={e.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
          <span className="min-w-0">
            <span className="block truncate">{EVENT_LABELS[e.type]}</span>
            <span className="text-xs text-zinc-500">{formatThaiDateTime(e.at)}</span>
          </span>
          <SeverityBadge severity={e.severity} />
        </li>
      ))}
    </ul>
  );
}
