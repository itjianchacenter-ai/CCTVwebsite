import { getCamera } from "@/lib/cameras";
import { getConfig } from "@/lib/config";

const SAFE_SEGMENT = /^[\w.-]+$/;

/**
 * Proxy สตรีม HLS จาก gateway ในเครือข่าย VPN
 * browser เรียก  /api/stream/cam-01/index.m3u8
 * server ไปดึง   {STREAM_GATEWAY_URL}/{streamPath}/index.m3u8
 * ไฟล์ segment ใน playlist เป็น relative path จึงวิ่งผ่าน route นี้ต่อโดยอัตโนมัติ
 */
export async function GET(req: Request, ctx: RouteContext<"/api/stream/[id]/[...path]">) {
  const { id, path } = await ctx.params;
  const camera = getCamera(id);
  if (!camera) return new Response("not found", { status: 404 });

  const { mode, gatewayUrl } = getConfig();
  if (mode !== "live" || !gatewayUrl) {
    return new Response("streaming is disabled in mock mode", { status: 404 });
  }
  if (path.some((p) => p === ".." || !SAFE_SEGMENT.test(p))) {
    return new Response("bad path", { status: 400 });
  }

  const search = new URL(req.url).search;
  const target = `${gatewayUrl}/${encodeURIComponent(camera.streamPath)}/${path.join("/")}${search}`;

  try {
    const upstream = await fetch(target, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
    return new Response(upstream.body, {
      status: upstream.status,
      headers: {
        "Content-Type": upstream.headers.get("content-type") ?? "application/octet-stream",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return new Response("gateway unreachable (check VPN)", { status: 504 });
  }
}
