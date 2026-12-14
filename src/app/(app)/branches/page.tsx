import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { BranchStatus } from "@/components/branch-status";
import { PageHeader, Skeleton } from "@/components/page-header";
import { getStatus } from "@/lib/monitor";

export const metadata: Metadata = { title: "สถานะสาขา" };

export default function BranchesPage() {
  return (
    <>
      <PageHeader title="สถานะสาขา" description="การเชื่อมต่อ VPN และสัญญาณกล้องของแต่ละสาขา อัปเดตเองทุก 20 วินาที" />
      <Suspense fallback={<Skeleton className="h-[60vh]" />}>
        <BranchesContent />
      </Suspense>
    </>
  );
}

async function BranchesContent() {
  await connection();
  return <BranchStatus initial={await getStatus()} />;
}
