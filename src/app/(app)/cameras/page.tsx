import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { PageHeader, Skeleton, StatusBadge } from "@/components/page-header";
import { listCameras } from "@/lib/cameras";
import { getStatus } from "@/lib/monitor";
import { cameraStates } from "@/lib/status-shared";

export const metadata: Metadata = { title: "กล้อง" };

export default function CamerasPage() {
  const cameras = listCameras();
  return (
    <>
      <PageHeader title="กล้อง" description={`ทั้งหมด ${cameras.length} ตัว · แก้ไขรายการได้ที่ data/cameras.csv`} />
      <Suspense fallback={<Skeleton className="h-[60vh]" />}>
        <CameraTable />
      </Suspense>
    </>
  );
}

async function CameraTable() {
  await connection();
  const states = cameraStates(await getStatus());
  return (
    <div className="overflow-x-auto rounded-xl border border-white/10">
      <table className="w-full text-left text-sm">
        <thead className="bg-zinc-900 text-zinc-400">
          <tr>
            <th className="px-4 py-3 font-medium">ชื่อ</th>
            <th className="px-4 py-3 font-medium">สถานที่</th>
            <th className="px-4 py-3 font-medium">ตำแหน่ง</th>
            <th className="px-4 py-3 font-medium">IP (VPN)</th>
            <th className="px-4 py-3 font-medium">รุ่น</th>
            <th className="px-4 py-3 font-medium">สถานะ</th>
            <th className="px-4 py-3 font-medium">บันทึก</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/5">
          {listCameras().map((c) => (
            <tr key={c.id} className="hover:bg-white/5">
              <td className="px-4 py-3">
                <Link href={`/cameras/${c.id}`} className="font-medium text-emerald-400 hover:underline">
                  {c.name}
                </Link>
              </td>
              <td className="px-4 py-3">{c.site}</td>
              <td className="px-4 py-3 text-zinc-400">{c.location}</td>
              <td className="px-4 py-3 font-mono text-xs text-zinc-400">{c.ip}</td>
              <td className="px-4 py-3 text-zinc-400">{c.model}</td>
              <td className="px-4 py-3">
                <StatusBadge state={states.get(c.id) ?? "unknown"} />
              </td>
              <td className="px-4 py-3">{c.recording ? "✓" : "-"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
