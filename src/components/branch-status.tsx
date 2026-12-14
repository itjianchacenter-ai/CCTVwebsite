"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { formatThaiDateTime } from "@/lib/events";
import {
  CAMERA_STATE_LABELS,
  SITE_STATE_LABELS,
  formatDuration,
  type CameraState,
  type SiteState,
  type SiteStatus,
  type StatusSnapshot,
} from "@/lib/status-shared";
import { StatCard } from "./page-header";

const REFRESH_MS = 20_000;

const SITE_STYLE: Record<SiteState, { dot: string; text: string }> = {
  ok: { dot: "bg-emerald-400", text: "text-emerald-300" },
  partial: { dot: "bg-amber-400", text: "text-amber-300" },
  down: { dot: "bg-red-500", text: "text-red-300" },
  unknown: { dot: "bg-zinc-500", text: "text-zinc-400" },
};
const CAMERA_DOT: Record<CameraState, string> = { online: "bg-emerald-400", offline: "bg-red-500", unknown: "bg-zinc-600" };

/** เรียงสาขาที่มีปัญหาขึ้นก่อน */
const ORDER: Record<SiteState, number> = { down: 0, partial: 1, unknown: 2, ok: 3 };

type Filter = "all" | "problem";

export function BranchStatus({ initial }: { initial: StatusSnapshot }) {
  const [snapshot, setSnapshot] = useState(initial);
  const [stale, setStale] = useState(false);
  const [now, setNow] = useState(() => Date.parse(initial.checkedAt));
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const res = await fetch("/api/status", { cache: "no-store" });
        if (!res.ok) throw new Error(String(res.status));
        const next = (await res.json()) as StatusSnapshot;
        if (!alive) return;
        setSnapshot(next);
        setNow(Date.parse(next.checkedAt));
        setStale(false);
      } catch {
        if (alive) setStale(true);
      }
    };
    const timer = setInterval(load, REFRESH_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);

  const { totals } = snapshot;
  const problems = totals.down + totals.partial;
  const sites = useMemo(() => {
    const q = query.trim().toLowerCase();
    return snapshot.sites
      .filter((s) => (filter === "all" || s.state === "down" || s.state === "partial") && (!q || `${s.name} ${s.code} ${s.subnet}`.toLowerCase().includes(q)))
      .sort((a, b) => ORDER[a.state] - ORDER[b.state] || a.code.localeCompare(b.code));
  }, [snapshot, filter, query]);

  return (
    <div className="flex flex-col gap-4">
      {snapshot.mode === "mock" && (
        <Notice tone="info">โหมดจำลอง: สถานะในหน้านี้เป็นข้อมูลตัวอย่าง จะเป็นสถานะจริงเมื่อเชื่อมกับเครื่องบันทึกที่สำนักงานใหญ่แล้ว</Notice>
      )}
      {snapshot.mode === "live" && !snapshot.configured && (
        <Notice tone="warn">
          ยังไม่ได้ตั้งค่า <code className="font-mono">GATEWAY_METRICS_URL</code> จึงยังตรวจสถานะกล้องไม่ได้
        </Notice>
      )}
      {snapshot.mode === "live" && snapshot.configured && !snapshot.gatewayOk && (
        <Notice tone="bad">เว็บติดต่อเครื่องบันทึกไม่ได้: สถานะด้านล่างเป็นค่าล่าสุดที่ทราบ อาจไม่ตรงกับตอนนี้</Notice>
      )}
      {stale && <Notice tone="warn">โหลดสถานะล่าสุดไม่ได้ กำลังลองใหม่…</Notice>}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="สาขาปกติ" value={`${totals.ok}/${totals.sites}`} tone="good" />
        <StatCard label="ติดต่อไม่ได้ทั้งสาขา" value={totals.down} tone={totals.down ? "bad" : "default"} hint="VPN/เน็ตสาขาหลุด หรือไฟดับ" />
        <StatCard label="บางกล้องไม่มีสัญญาณ" value={totals.partial} hint={`กล้องออฟไลน์รวม ${totals.offline} ตัว`} />
        <StatCard label="กล้องออนไลน์" value={`${totals.online}/${totals.cameras}`} hint={`ตรวจล่าสุด ${formatThaiDateTime(snapshot.checkedAt)}`} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex overflow-hidden rounded-md border border-white/10 text-sm">
          <FilterButton active={filter === "all"} onClick={() => setFilter("all")}>
            ทั้งหมด ({totals.sites})
          </FilterButton>
          <FilterButton active={filter === "problem"} onClick={() => setFilter("problem")}>
            มีปัญหา ({problems})
          </FilterButton>
        </div>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="ค้นหาสาขา"
          aria-label="ค้นหาสาขา"
          className="w-48 rounded-md border border-white/10 bg-zinc-900 px-3 py-1.5 text-sm outline-none focus:border-emerald-500"
        />
      </div>

      <div className="overflow-x-auto rounded-xl border border-white/10">
        <table className="w-full text-left text-sm">
          <thead className="bg-zinc-900 text-zinc-400">
            <tr>
              <th className="px-4 py-3 font-medium">สาขา</th>
              <th className="px-4 py-3 font-medium">สถานะ</th>
              <th className="px-4 py-3 font-medium">กล้อง</th>
              <th className="px-4 py-3 font-medium">อยู่ในสถานะนี้มา</th>
              <th className="px-4 py-3 font-medium">วง IP</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {sites.map((site) => (
              <SiteRows key={site.code} site={site} now={now} open={open === site.code} onToggle={() => setOpen(open === site.code ? null : site.code)} />
            ))}
            {sites.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-zinc-500">
                  {filter === "problem" && !query ? "ทุกสาขาปกติ" : "ไม่พบสาขาที่ค้นหา"}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function SiteRows({ site, now, open, onToggle }: { site: SiteStatus; now: number; open: boolean; onToggle: () => void }) {
  const style = SITE_STYLE[site.state];
  return (
    <>
      <tr className="cursor-pointer hover:bg-white/5" onClick={onToggle}>
        <td className="px-4 py-3">
          <button type="button" aria-expanded={open} className="flex items-center gap-2 font-medium">
            <span className={`text-xs text-zinc-500 transition-transform ${open ? "rotate-90" : ""}`}>▶</span>
            {site.name}
          </button>
        </td>
        <td className="whitespace-nowrap px-4 py-3">
          <span className={`inline-flex items-center gap-2 ${style.text}`}>
            <span className={`h-2 w-2 rounded-full ${style.dot}`} />
            {SITE_STATE_LABELS[site.state]}
          </span>
        </td>
        <td className="px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="whitespace-nowrap tabular-nums text-zinc-300">
              {site.online}/{site.total}
            </span>
            <span className="flex gap-1" aria-hidden>
              {site.cameras.map((c) => (
                <span key={c.id} title={`${c.name}: ${CAMERA_STATE_LABELS[c.state]}`} className={`h-2 w-2 rounded-full ${CAMERA_DOT[c.state]}`} />
              ))}
            </span>
          </div>
        </td>
        <td className="whitespace-nowrap px-4 py-3 text-zinc-400">{site.since && site.state !== "unknown" ? formatDuration(now - Date.parse(site.since)) : "-"}</td>
        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-zinc-500">{site.subnet}</td>
        <td className="whitespace-nowrap px-4 py-3 text-right">
          <Link href={`/live?site=${encodeURIComponent(site.name)}`} onClick={(e) => e.stopPropagation()} className="text-emerald-400 hover:underline">
            ดูสด →
          </Link>
        </td>
      </tr>
      {open && (
        <tr className="bg-zinc-950/60">
          <td colSpan={6} className="px-4 py-4">
            <p className="mb-3 text-xs text-zinc-500">
              router <span className="font-mono">{site.routerIp}</span>
              {site.since && <> · เปลี่ยนสถานะเมื่อ {formatThaiDateTime(site.since)}</>}
            </p>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {site.cameras.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 rounded-md border border-white/10 px-3 py-2">
                  <Link href={`/cameras/${c.id}`} className="truncate hover:underline">
                    {c.name}
                  </Link>
                  <span className="flex shrink-0 items-center gap-2 text-xs text-zinc-400">
                    {c.state === "offline" && c.since && <span>{formatDuration(now - Date.parse(c.since))}</span>}
                    <span className={`h-2 w-2 rounded-full ${CAMERA_DOT[c.state]}`} />
                    {CAMERA_STATE_LABELS[c.state]}
                  </span>
                </li>
              ))}
            </ul>
          </td>
        </tr>
      )}
    </>
  );
}

function FilterButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={`px-3 py-1.5 ${active ? "bg-white/15" : "hover:bg-white/5"}`}>
      {children}
    </button>
  );
}

function Notice({ tone, children }: { tone: "info" | "warn" | "bad"; children: React.ReactNode }) {
  const style = {
    info: "border-sky-500/30 bg-sky-500/10 text-sky-200",
    warn: "border-amber-500/30 bg-amber-500/10 text-amber-200",
    bad: "border-red-500/30 bg-red-500/10 text-red-200",
  }[tone];
  return <p className={`rounded-md border px-3 py-2 text-sm ${style}`}>{children}</p>;
}
