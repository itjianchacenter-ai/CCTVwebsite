"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [
  { href: "/", label: "ภาพรวม", icon: "▦" },
  { href: "/live", label: "ดูสด", icon: "◉" },
  { href: "/playback", label: "ดูย้อนหลัง", icon: "↺" },
  { href: "/cameras", label: "กล้อง", icon: "▣" },
  { href: "/branches", label: "สถานะสาขา", icon: "⇄" },
  { href: "/events", label: "เหตุการณ์", icon: "⚑" },
  { href: "/settings", label: "ตั้งค่า", icon: "⚙" },
];

export function Sidebar() {
  const pathname = usePathname();
  return (
    <aside className="hidden w-56 shrink-0 flex-col border-r border-white/10 bg-zinc-950 md:flex">
      <div className="flex h-14 items-center gap-2 border-b border-white/10 px-4">
        <span className="grid h-8 w-8 place-items-center rounded-md bg-emerald-500/15 text-emerald-400">◉</span>
        <span className="font-semibold">Jiancha CCTV</span>
      </div>
      <nav className="flex flex-col gap-1 p-3">
        {NAV.map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm transition ${
                active ? "bg-white/10 text-white" : "text-zinc-400 hover:bg-white/5 hover:text-white"
              }`}
            >
              <span className="w-4 text-center">{item.icon}</span>
              {item.label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}

export function MobileNav() {
  const pathname = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto border-b border-white/10 px-3 py-2 md:hidden">
      {NAV.map((item) => {
        const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm ${active ? "bg-white/10" : "text-zinc-400"}`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
