import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader, Skeleton } from "@/components/page-header";
import { getCamera, listCameras } from "@/lib/cameras";

export const metadata: Metadata = { title: "ดูย้อนหลัง" };

/** ช่วงที่มีไฟล์บันทึก (ตัวอย่าง) หน่วยเป็นชั่วโมง 0–24: ระบบจริงให้ดึงจาก NVR playback API */
function mockSegments(seed: string): [number, number][] {
  const n = [...seed].reduce((s, c) => s + c.charCodeAt(0), 0);
  return [
    [0, 6 + (n % 3)],
    [9 + (n % 2), 13],
    [14, 18 + (n % 4)],
    [22 - (n % 2), 24],
  ];
}

function todayBangkok() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(new Date());
}

export default function PlaybackPage({ searchParams }: PageProps<"/playback">) {
  return (
    <>
      <PageHeader title="ดูย้อนหลัง" description="เลือกกล้องและวันที่เพื่อดูไฟล์บันทึก" />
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
  const segments = mockSegments(camera.id + date);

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

      <div className="grid aspect-video max-h-[60vh] w-full place-items-center rounded-xl border border-white/10 bg-black text-center text-sm text-zinc-500">
        <div>
          <p className="text-base text-zinc-300">
            {camera.name} · {date}
          </p>
          <p className="mt-1">ตัวเล่นภาพย้อนหลัง: ต้องเชื่อม playback API ของ NVR ผ่าน VPN</p>
        </div>
      </div>

      <div className="mt-4 rounded-xl border border-white/10 bg-zinc-900 p-4">
        <p className="mb-2 text-sm text-zinc-400">ไทม์ไลน์การบันทึก</p>
        <div className="relative h-8 overflow-hidden rounded bg-zinc-800">
          {segments.map(([start, end]) => (
            <div
              key={start}
              className="absolute inset-y-0 bg-emerald-500/60"
              style={{ left: `${(start / 24) * 100}%`, width: `${((end - start) / 24) * 100}%` }}
              title={`${start}:00 – ${end}:00`}
            />
          ))}
        </div>
        <div className="mt-1 flex justify-between font-mono text-[10px] text-zinc-500">
          {[0, 3, 6, 9, 12, 15, 18, 21, 24].map((h) => (
            <span key={h}>{String(h).padStart(2, "0")}:00</span>
          ))}
        </div>
      </div>
    </>
  );
}
