import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader, SeverityBadge, Skeleton } from "@/components/page-header";
import { EVENT_LABELS, formatThaiDateTime, listEvents, type EventType } from "@/lib/events";

export const metadata: Metadata = { title: "เหตุการณ์" };

const TYPES = Object.keys(EVENT_LABELS) as EventType[];

export default function EventsPage({ searchParams }: PageProps<"/events">) {
  return (
    <>
      <PageHeader title="เหตุการณ์" description="การแจ้งเตือนจากกล้องและระบบบันทึก (ข้อมูลตัวอย่าง)" />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <EventsContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function EventsContent({ searchParams }: Pick<PageProps<"/events">, "searchParams">) {
  const { type } = await searchParams;
  const selected = TYPES.find((t) => t === type);
  const events = listEvents({ type: selected });

  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        <FilterLink href="/events" active={!selected} label="ทั้งหมด" />
        {TYPES.map((t) => (
          <FilterLink key={t} href={`/events?type=${t}`} active={selected === t} label={EVENT_LABELS[t]} />
        ))}
      </div>

      <div className="overflow-x-auto rounded-xl border border-white/10">
        <table className="w-full text-left text-sm">
          <thead className="bg-zinc-900 text-zinc-400">
            <tr>
              <th className="px-4 py-3 font-medium">เวลา</th>
              <th className="px-4 py-3 font-medium">กล้อง</th>
              <th className="px-4 py-3 font-medium">ประเภท</th>
              <th className="px-4 py-3 font-medium">ระดับ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {events.map((e) => (
              <tr key={e.id} className="hover:bg-white/5">
                <td className="whitespace-nowrap px-4 py-3 text-zinc-400">{formatThaiDateTime(e.at)}</td>
                <td className="px-4 py-3">
                  <Link href={`/cameras/${e.cameraId}`} className="text-emerald-400 hover:underline">
                    {e.cameraName}
                  </Link>
                </td>
                <td className="px-4 py-3">{EVENT_LABELS[e.type]}</td>
                <td className="px-4 py-3">
                  <SeverityBadge severity={e.severity} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function FilterLink({ href, active, label }: { href: string; active: boolean; label: string }) {
  return (
    <Link
      href={href}
      className={`rounded-full border px-3 py-1 ${active ? "border-emerald-500 bg-emerald-500/10 text-emerald-300" : "border-white/10 text-zinc-400 hover:bg-white/5"}`}
    >
      {label}
    </Link>
  );
}
