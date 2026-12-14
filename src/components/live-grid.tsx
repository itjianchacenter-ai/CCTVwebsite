"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { PublicCamera } from "@/lib/cameras";
import { cameraStates, type CameraState, type StatusSnapshot } from "@/lib/status-shared";
import { CameraView } from "./camera-view";

const LAYOUTS = [
  { size: 1, cols: "grid-cols-1" },
  { size: 4, cols: "grid-cols-2" },
  { size: 9, cols: "grid-cols-3" },
  { size: 16, cols: "grid-cols-4" },
] as const;
const DEFAULT_LAYOUT = LAYOUTS[2];

const STATUS_REFRESH_MS = 30_000;

/** สถานะกล้องล่าสุด (อัปเดตเองเป็นระยะ จอที่เปิดค้างจึงเห็นจุดสถานะตรงกับตอนนี้) */
function useCameraStates(): Map<string, CameraState> | null {
  const [states, setStates] = useState<Map<string, CameraState> | null>(null);
  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const res = await fetch("/api/status", { cache: "no-store" });
        if (alive && res.ok) setStates(cameraStates((await res.json()) as StatusSnapshot));
      } catch {
        // ใช้ค่าล่าสุดที่มีต่อไป
      }
    };
    const timer = setInterval(load, STATUS_REFRESH_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);
  return states;
}

const BUTTON = "rounded-md border border-white/10 px-3 py-1.5 text-sm hover:bg-white/5";

/**
 * grid ดูสด: มุมมองปัจจุบัน (จำนวนช่อง / สถานที่ / หน้า / โหมดจอมอนิเตอร์) เก็บไว้ใน URL
 * → ตั้งเป็นหน้าแรกของ browser บนจอมอนิเตอร์ได้ เปิดเครื่องใหม่ก็กลับมาที่มุมมองเดิม
 */
export function LiveGrid({ cameras, sites, live }: { cameras: PublicCamera[]; sites: string[]; live: boolean }) {
  const params = useSearchParams();
  const [layout, setLayout] = useState(
    () => LAYOUTS.find((l) => String(l.size) === params.get("grid")) ?? DEFAULT_LAYOUT,
  );
  const [site, setSite] = useState(() => {
    const wanted = params.get("site");
    return wanted && sites.includes(wanted) ? wanted : "all";
  });
  const [page, setPage] = useState(() => Math.max(0, (Number(params.get("page")) || 1) - 1));
  /** โหมดจอมอนิเตอร์: grid เต็มหน้าจอ ไม่มีเมนู */
  const [wall, setWall] = useState(() => params.get("wall") === "1");

  const filtered = useMemo(() => cameras.filter((c) => site === "all" || c.site === site), [cameras, site]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / layout.size));
  const current = Math.min(page, pageCount - 1);
  const states = useCameraStates();
  const visible = filtered
    .slice(current * layout.size, (current + 1) * layout.size)
    .map((c) => ({ ...c, status: states?.get(c.id) ?? c.status }));

  useEffect(() => {
    const query = new URLSearchParams();
    if (layout.size !== DEFAULT_LAYOUT.size) query.set("grid", String(layout.size));
    if (site !== "all") query.set("site", site);
    if (current > 0) query.set("page", String(current + 1));
    if (wall) query.set("wall", "1");
    const search = query.toString();
    window.history.replaceState(null, "", search ? `?${search}` : window.location.pathname);
  }, [layout, site, current, wall]);

  useEffect(() => {
    if (!wall) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setWall(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [wall]);

  const enterWall = () => {
    setWall(true);
    // ขอเต็มจอด้วย (browser อนุญาตเฉพาะตอนผู้ใช้กดเอง; ถ้าไม่ได้ก็ยังเป็น grid เต็มหน้าต่าง)
    document.documentElement.requestFullscreen?.().catch(() => {});
  };
  const exitWall = () => {
    setWall(false);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  };

  const pager = (
    <div className="flex items-center gap-2 text-sm text-zinc-400">
      <button disabled={current === 0} onClick={() => setPage(current - 1)} className="rounded px-2 py-1 hover:bg-white/5 disabled:opacity-30">
        ‹
      </button>
      หน้า {current + 1}/{pageCount}
      <button disabled={current >= pageCount - 1} onClick={() => setPage(current + 1)} className="rounded px-2 py-1 hover:bg-white/5 disabled:opacity-30">
        ›
      </button>
    </div>
  );

  const grid = (
    <div className={`grid gap-2 ${layout.cols}`}>
      {visible.map((camera) => (
        <CameraView
          key={camera.id}
          camera={camera}
          live={live}
          quality={layout.size === 1 ? "main" : "sub"}
          refreshMs={layout.size === 1 ? 1000 : 3000}
        />
      ))}
    </div>
  );

  if (wall) {
    return (
      <div className="group fixed inset-0 z-50 grid place-items-center overflow-hidden bg-black">
        {/* กว้างสุดเท่าที่ความสูงจอรับได้ (ช่องภาพ 16:9) จะได้ไม่ล้นจอ */}
        <div className="w-full" style={{ maxWidth: "calc((100vh - 16px) * 16 / 9)" }}>
          {grid}
        </div>
        <div className="absolute right-3 top-3 flex items-center gap-3 rounded-lg bg-zinc-900/90 px-3 py-2 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
          {pager}
          <button onClick={exitWall} className={BUTTON}>
            ออกจากโหมดจอมอนิเตอร์ (Esc)
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <select
          value={site}
          onChange={(e) => {
            setSite(e.target.value);
            setPage(0);
          }}
          className="rounded-md border border-white/10 bg-zinc-900 px-3 py-1.5 text-sm"
        >
          <option value="all">ทุกสถานที่</option>
          {sites.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <div className="flex overflow-hidden rounded-md border border-white/10">
          {LAYOUTS.map((l) => (
            <button
              key={l.size}
              onClick={() => {
                setLayout(l);
                setPage(0);
              }}
              className={`px-3 py-1.5 text-sm ${l.size === layout.size ? "bg-white/15" : "hover:bg-white/5"}`}
            >
              {l.size}
            </button>
          ))}
        </div>

        <button onClick={enterWall} className={BUTTON}>
          โหมดจอมอนิเตอร์
        </button>

        <div className="ml-auto">{pager}</div>
      </div>

      {grid}
    </div>
  );
}
