import { getCamera, recordingPath } from "@/lib/cameras";
import { getConfig } from "@/lib/config";
import { isValidDate, listRecordings, mockRecordings } from "@/lib/playback";

/** GET /api/playback/cam-01/list?date=2026-12-11 → ช่วงเวลาที่มีไฟล์บันทึกของวันนั้น (เวลาไทย) */
export async function GET(req: Request, ctx: RouteContext<"/api/playback/[id]/list">) {
  const { id } = await ctx.params;
  const camera = getCamera(id);
  if (!camera) return Response.json({ error: "not found" }, { status: 404 });

  const date = new URL(req.url).searchParams.get("date") ?? "";
  if (!isValidDate(date)) return Response.json({ error: "invalid date" }, { status: 400 });

  const { mode, playbackUrl } = getConfig();
  const headers = { "Cache-Control": "no-store" };

  if (mode === "mock") return Response.json({ mock: true, spans: mockRecordings(camera.id, date) }, { headers });
  if (!playbackUrl) return Response.json({ error: "ยังไม่ได้ตั้งค่า PLAYBACK_URL" }, { status: 503, headers });

  try {
    const spans = await listRecordings(playbackUrl, recordingPath(camera), date);
    return Response.json({ mock: false, spans }, { headers });
  } catch {
    return Response.json({ error: "เชื่อมต่อ playback server ไม่ได้" }, { status: 502, headers });
  }
}
