import { getCamera } from "@/lib/cameras";
import { getConfig } from "@/lib/config";

const SAFE_SEGMENT = /^[\w.-]+$/;

/**
 * Proxy สตรีม HLS จาก gateway (MediaMTX) ในเครือข่าย VPN
 * browser เรียก  /api/stream/cam-01/main/index.m3u8   (หรือ /sub/ สำหรับภาพย่อย)
 * server ไปดึง   {STREAM_GATEWAY_URL}/{streamPath หรือ subStreamPath}/index.m3u8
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

  const [quality, ...rest] = path;
  if (quality !== "main" && quality !== "sub") return new Response("bad quality", { status: 400 });
  if (rest.length === 0 || rest.some((p) => p === ".." || !SAFE_SEGMENT.test(p))) {
    return new Response("bad path", { status: 400 });
  }
  // ถ้ากล้องไม่มี sub-stream ให้ใช้ภาพหลักแทน
  const streamPath = quality === "sub" ? (camera.subStreamPath ?? camera.streamPath) : camera.streamPath;

  const search = new URL(req.url).search;
  const target = `${gatewayUrl}/${encodeURIComponent(streamPath)}/${rest.join("/")}${search}`;

  try {
    const upstream = await fetch(target, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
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
