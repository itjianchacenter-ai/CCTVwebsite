"use client";

import { useMemo, useState } from "react";
import type { PublicCamera } from "@/lib/cameras";
import { CameraView } from "./camera-view";

const LAYOUTS = [
  { size: 1, cols: "grid-cols-1" },
  { size: 4, cols: "grid-cols-2" },
  { size: 9, cols: "grid-cols-3" },
  { size: 16, cols: "grid-cols-4" },
] as const;

export function LiveGrid({ cameras, sites, live }: { cameras: PublicCamera[]; sites: string[]; live: boolean }) {
  const [layout, setLayout] = useState<(typeof LAYOUTS)[number]>(LAYOUTS[2]);
  const [site, setSite] = useState<string>("all");
  const [page, setPage] = useState(0);

  const filtered = useMemo(() => cameras.filter((c) => site === "all" || c.site === site), [cameras, site]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / layout.size));
  const current = Math.min(page, pageCount - 1);
  const visible = filtered.slice(current * layout.size, (current + 1) * layout.size);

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

        <div className="ml-auto flex items-center gap-2 text-sm text-zinc-400">
          <button disabled={current === 0} onClick={() => setPage(current - 1)} className="rounded px-2 py-1 hover:bg-white/5 disabled:opacity-30">
            ‹
          </button>
          หน้า {current + 1}/{pageCount}
          <button disabled={current >= pageCount - 1} onClick={() => setPage(current + 1)} className="rounded px-2 py-1 hover:bg-white/5 disabled:opacity-30">
            ›
          </button>
        </div>
      </div>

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
    </div>
  );
}
