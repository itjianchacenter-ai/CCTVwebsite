import type { Metadata } from "next";
import { Suspense } from "react";
import { LiveGrid } from "@/components/live-grid";
import { PageHeader, Skeleton } from "@/components/page-header";
import { listCameras, listSites, toPublicCamera } from "@/lib/cameras";
import { getRuntimeConfig } from "@/lib/config";

export const metadata: Metadata = { title: "ดูสด" };

export default function LivePage() {
  return (
    <>
      <PageHeader title="ดูสด" description="ภาพสดจากกล้องทุกจุด" />
      <Suspense fallback={<Skeleton className="h-[60vh]" />}>
        <LiveContent />
      </Suspense>
    </>
  );
}

async function LiveContent() {
  const { mode } = await getRuntimeConfig();
  return (
    <>
      {mode === "mock" && (
        <p className="mb-4 rounded-md border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-sm text-sky-200">
          โหมดจำลอง: แสดงภาพนิ่งรีเฟรชอัตโนมัติ ตั้ง <code className="font-mono">CCTV_MODE=live</code> เพื่อดูสตรีมจริงผ่าน VPN
        </p>
      )}
      <LiveGrid cameras={listCameras().map(toPublicCamera)} sites={listSites()} live={mode === "live"} />
    </>
  );
}
