import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader, SeverityBadge, Skeleton } from "@/components/page-header";
import { getRuntimeConfig } from "@/lib/config";
import { EVENT_LABELS, LIVE_EVENT_TYPES, formatThaiDateTime, type CctvEvent, type EventType } from "@/lib/events";
import { listEvents } from "@/lib/monitor";

export const metadata: Metadata = { title: "เหตุการณ์" };

const ALL_TYPES = Object.keys(EVENT_LABELS) as EventType[];
const PAGE_SIZE = 200;

export default function EventsPage({ searchParams }: PageProps<"/events">) {
  return (
    <>
      <PageHeader title="เหตุการณ์" description="สาขาและกล้องที่หลุด/กลับมาเชื่อมต่อ" />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <EventsContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function EventsContent({ searchParams }: Pick<PageProps<"/events">, "searchParams">) {
  const { type } = await searchParams;
  const { mode } = await getRuntimeConfig();
  // โหมด live แสดงเฉพาะประเภทที่ระบบตรวจได้จริง
  const types = mode === "live" ? LIVE_EVENT_TYPES : ALL_TYPES;
  const selected = types.find((t) => t === type);
  const events = listEvents({ type: selected, limit: PAGE_SIZE });

  return (
    <>
      {mode === "mock" && (
        <p className="mb-4 rounded-md border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-sm text-sky-200">
          โหมดจำลอง: เหตุการณ์ในหน้านี้เป็นข้อมูลตัวอย่าง
        </p>
      )}
      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        <FilterLink href="/events" active={!selected} label="ทั้งหมด" />
        {types.map((t) => (
          <FilterLink key={t} href={`/events?type=${t}`} active={selected === t} label={EVENT_LABELS[t]} />
        ))}
      </div>

      <div className="overflow-x-auto rounded-xl border border-white/10">
        <table className="w-full text-left text-sm">
          <thead className="bg-zinc-900 text-zinc-400">
            <tr>
              <th className="px-4 py-3 font-medium">เวลา</th>
              <th className="px-4 py-3 font-medium">ที่</th>
              <th className="px-4 py-3 font-medium">เหตุการณ์</th>
              <th className="px-4 py-3 font-medium">ระดับ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {events.map((e) => (
              <tr key={e.id} className="hover:bg-white/5">
                <td className="whitespace-nowrap px-4 py-3 text-zinc-400">{formatThaiDateTime(e.at)}</td>
                <td className="whitespace-nowrap px-4 py-3">
                  <Where event={e} />
                </td>
                <td className="px-4 py-3">{e.message}</td>
                <td className="px-4 py-3">
                  <SeverityBadge severity={e.severity} />
                </td>
              </tr>
            ))}
            {events.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-10 text-center text-zinc-500">
                  ยังไม่มีเหตุการณ์
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {events.length === PAGE_SIZE && <p className="mt-3 text-xs text-zinc-500">แสดง {PAGE_SIZE} รายการล่าสุด</p>}
    </>
  );
}

function Where({ event }: { event: CctvEvent }) {
  if (event.cameraId) {
    return (
      <Link href={`/cameras/${event.cameraId}`} className="text-emerald-400 hover:underline">
        {event.cameraName}
        {event.siteName && <span className="text-zinc-500"> · {event.siteName}</span>}
      </Link>
    );
  }
  if (event.siteCode) {
    return (
      <Link href="/branches" className="text-emerald-400 hover:underline">
        {event.siteName ?? event.siteCode}
      </Link>
    );
  }
  return <span className="text-zinc-400">ระบบ</span>;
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
