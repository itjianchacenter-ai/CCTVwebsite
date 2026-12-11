import { getCamera } from "@/lib/cameras";
import { getConfig } from "@/lib/config";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * ภาพนิ่งล่าสุดของกล้อง
 * - mock: สร้างภาพ SVG จำลอง
 * - live: server ไปดึง snapshotUrl ในเครือข่าย VPN แล้วส่งต่อให้ browser
 */
export async function GET(_req: Request, ctx: RouteContext<"/api/cameras/[id]/snapshot">) {
  const { id } = await ctx.params;
  const camera = getCamera(id);
  if (!camera) return new Response("not found", { status: 404 });

  const { mode } = getConfig();
  if (mode === "mock") {
    return new Response(mockSnapshot(camera.name, camera.site, camera.status === "online"), {
      headers: { "Content-Type": "image/svg+xml", ...NO_STORE },
    });
  }

  if (!camera.snapshotUrl) return new Response("snapshot not configured", { status: 404 });

  try {
    // TODO: ถ้ากล้องต้องใช้ Basic/Digest auth ให้เพิ่ม header ที่นี่ (เก็บรหัสใน env ห้าม hard-code)
    const upstream = await fetch(camera.snapshotUrl, { cache: "no-store", signal: AbortSignal.timeout(5000) });
    if (!upstream.ok || !upstream.body) return new Response("upstream error", { status: 502 });
    return new Response(upstream.body, {
      headers: { "Content-Type": upstream.headers.get("content-type") ?? "image/jpeg", ...NO_STORE },
    });
  } catch {
    return new Response("camera unreachable (check VPN)", { status: 504 });
  }
}

function escapeXml(s: string) {
  return s.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]!);
}

function mockSnapshot(name: string, site: string, online: boolean): string {
  const time = new Intl.DateTimeFormat("th-TH", {
    dateStyle: "short",
    timeStyle: "medium",
    timeZone: "Asia/Bangkok",
  }).format(new Date());
  const hue = [...name].reduce((h, c) => (h + c.charCodeAt(0)) % 360, 0);

  if (!online) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"><rect width="640" height="360" fill="#111827"/><text x="320" y="190" fill="#6b7280" font-family="sans-serif" font-size="22" text-anchor="middle">NO SIGNAL</text></svg>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="hsl(${hue} 35% 22%)"/><stop offset="1" stop-color="hsl(${(hue + 60) % 360} 30% 10%)"/>
  </linearGradient></defs>
  <rect width="640" height="360" fill="url(#g)"/>
  <g stroke="rgba(255,255,255,0.06)">${Array.from({ length: 15 }, (_, i) => `<line x1="${i * 45}" y1="0" x2="${i * 45}" y2="360"/>`).join("")}</g>
  <text x="16" y="344" fill="rgba(255,255,255,0.7)" font-family="monospace" font-size="14">${escapeXml(site)}</text>
  <text x="624" y="344" fill="#fff" font-family="monospace" font-size="14" text-anchor="end">${escapeXml(time)}</text>
  <text x="320" y="190" fill="rgba(255,255,255,0.25)" font-family="sans-serif" font-size="28" text-anchor="middle">MOCK FEED</text>
</svg>`;
}
