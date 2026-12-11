import { getCamera, recordingPath } from "@/lib/cameras";
import { getConfig } from "@/lib/config";

const MAX_DURATION = 3600;

/**
 * GET /api/playback/cam-01/video?start=<RFC3339>&duration=<วินาที>
 * ส่งต่อวิดีโอ fMP4 จาก MediaMTX /get ให้ <video> เล่นได้ทันที
 */
export async function GET(req: Request, ctx: RouteContext<"/api/playback/[id]/video">) {
  const { id } = await ctx.params;
  const camera = getCamera(id);
  if (!camera) return new Response("not found", { status: 404 });

  const { mode, playbackUrl } = getConfig();
  if (mode !== "live" || !playbackUrl) return new Response("playback is not available", { status: 404 });

  const params = new URL(req.url).searchParams;
  const start = new Date(params.get("start") ?? "");
  const duration = Number(params.get("duration"));
  if (Number.isNaN(start.getTime()) || !(duration > 0 && duration <= MAX_DURATION)) {
    return new Response("invalid start/duration", { status: 400 });
  }

  const target = new URL(`${playbackUrl}/get`);
  target.searchParams.set("path", recordingPath(camera));
  target.searchParams.set("start", start.toISOString());
  target.searchParams.set("duration", String(duration));
  target.searchParams.set("format", "fmp4");

  // timeout เฉพาะช่วงรอ header (ตัววิดีโออาจส่งนาน) และยกเลิกเมื่อผู้ใช้ปิดหน้า
  const connectTimeout = new AbortController();
  const timer = setTimeout(() => connectTimeout.abort(), 15_000);
  try {
    const upstream = await fetch(target, {
      cache: "no-store",
      signal: AbortSignal.any([req.signal, connectTimeout.signal]),
    });
    clearTimeout(timer);
    if (!upstream.ok || !upstream.body) {
      return new Response(upstream.status === 404 ? "no recording at this time" : "playback error", {
        status: upstream.status === 404 ? 404 : 502,
      });
    }
    return new Response(upstream.body, {
      headers: { "Content-Type": "video/mp4", "Cache-Control": "no-store" },
    });
  } catch {
    clearTimeout(timer);
    return new Response("playback server unreachable (check VPN/MediaMTX)", { status: 504 });
  }
}
