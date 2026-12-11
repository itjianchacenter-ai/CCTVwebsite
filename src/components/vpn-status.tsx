"use client";

import { useEffect, useState } from "react";
import type { GatewayHealth } from "@/lib/gateway";

const POLL_MS = 15_000;

function useGatewayHealth() {
  const [health, setHealth] = useState<GatewayHealth | null>(null);
  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const res = await fetch("/api/health", { cache: "no-store" });
        if (alive && res.ok) setHealth(await res.json());
      } catch {
        if (alive) setHealth(null);
      }
    };
    load();
    const timer = setInterval(load, POLL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);
  return health;
}

function describe(health: GatewayHealth | null) {
  if (!health) return { color: "bg-zinc-500", label: "กำลังตรวจสอบ…", detail: "" };
  if (health.mode === "mock") return { color: "bg-sky-400", label: "โหมดจำลอง", detail: "ยังไม่ได้ต่อ VPN" };
  if (health.reachable)
    return { color: "bg-emerald-400", label: "VPN เชื่อมต่อแล้ว", detail: `${health.latencyMs} ms` };
  return { color: "bg-red-500", label: "VPN ไม่เชื่อมต่อ", detail: health.error ?? "" };
}

/** ป้ายสถานะเล็กบน header */
export function VpnBadge() {
  const { color, label, detail } = describe(useGatewayHealth());
  return (
    <div className="flex items-center gap-2 rounded-full border border-white/10 px-3 py-1 text-xs" title={detail}>
      <span className={`h-2 w-2 rounded-full ${color}`} />
      {label}
    </div>
  );
}

/** การ์ดสถานะแบบละเอียดบนหน้าภาพรวม */
export function VpnCard() {
  const health = useGatewayHealth();
  const { color, label, detail } = describe(health);
  return (
    <div className="rounded-xl border border-white/10 bg-zinc-900 p-4">
      <p className="text-sm text-zinc-400">การเชื่อมต่อ VPN</p>
      <p className="mt-2 flex items-center gap-2 text-lg font-semibold">
        <span className={`h-2.5 w-2.5 rounded-full ${color}`} />
        {label}
      </p>
      <p className="mt-1 text-xs text-zinc-500">{detail || " "}</p>
    </div>
  );
}
