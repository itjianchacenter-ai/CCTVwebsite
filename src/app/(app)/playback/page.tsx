import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader, Skeleton } from "@/components/page-header";
import { PlaybackViewer } from "@/components/playback-viewer";
import { getCamera, listCameras } from "@/lib/cameras";

export const metadata: Metadata = { title: "ดูย้อนหลัง" };

function todayBangkok() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(new Date());
}

export default function PlaybackPage({ searchParams }: PageProps<"/playback">) {
  return (
    <>
      <PageHeader title="ดูย้อนหลัง" description="ภาพที่บันทึกไว้บน server กลาง (MediaMTX)" />
      <Suspense fallback={<Skeleton className="h-[60vh]" />}>
        <PlaybackContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function PlaybackContent({ searchParams }: Pick<PageProps<"/playback">, "searchParams">) {
  const params = await searchParams;
  const cameras = listCameras();
  const camera = getCamera(String(params.camera ?? "")) ?? cameras[0];
  const date = typeof params.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(params.date) ? params.date : todayBangkok();

  return (
    <>
      <form className="mb-6 flex flex-wrap items-end gap-3 text-sm">
        <label className="flex flex-col gap-1">
          กล้อง
          <select name="camera" defaultValue={camera.id} className="rounded-md border border-white/10 bg-zinc-900 px-3 py-2">
            {cameras.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.site})
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          วันที่
          <input type="date" name="date" defaultValue={date} className="rounded-md border border-white/10 bg-zinc-900 px-3 py-2" />
        </label>
        <button className="rounded-md bg-emerald-600 px-4 py-2 font-medium hover:bg-emerald-500">ค้นหา</button>
      </form>

      <PlaybackViewer key={`${camera.id}:${date}`} cameraId={camera.id} date={date} />
    </>
  );
}
