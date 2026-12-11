import "server-only";

/** ช่วงเวลาที่มีไฟล์บันทึก (ตรงกับผลจาก MediaMTX /list แต่ไม่มี url ภายใน) */
export type RecordingSpan = { start: string; duration: number };

const DAY_MS = 24 * 60 * 60 * 1000;

export function isValidDate(date: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(`${date}T00:00:00+07:00`));
}

/** ช่วง 00:00–24:00 ของวันนั้นตามเวลาไทย */
export function bangkokDayRange(date: string) {
  const start = new Date(`${date}T00:00:00+07:00`);
  return { start, end: new Date(start.getTime() + DAY_MS) };
}

/** ดึงรายการช่วงที่บันทึกไว้จาก MediaMTX playback server */
export async function listRecordings(playbackUrl: string, path: string, date: string): Promise<RecordingSpan[]> {
  const { start, end } = bangkokDayRange(date);
  const url = new URL(`${playbackUrl}/list`);
  url.searchParams.set("path", path);
  url.searchParams.set("start", start.toISOString());
  url.searchParams.set("end", end.toISOString());

  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
  if (res.status === 404) return []; // "no recording segments found"
  if (res.status === 400) {
    // MediaMTX ตอบ 400 เมื่อยังไม่เคยบันทึกกล้องนี้เลย (ยังไม่มีโฟลเดอร์) หรือ path ไม่อยู่ใน config
    const { error = "" } = (await res.json().catch(() => ({}))) as { error?: string };
    if (/no such file|no recording/i.test(error)) return [];
    throw new Error(`playback list failed: ${error || res.status}`);
  }
  if (!res.ok) throw new Error(`playback list failed: ${res.status}`);
  const spans = (await res.json()) as { start: string; duration: number }[];
  return spans.map(({ start, duration }) => ({ start, duration }));
}

/** ข้อมูลจำลองสำหรับโหมด mock: ไม่มีไฟล์หลังเวลาปัจจุบัน */
export function mockRecordings(cameraId: string, date: string): RecordingSpan[] {
  const n = [...cameraId + date].reduce((s, c) => s + c.charCodeAt(0), 0);
  const hours: [number, number][] = [
    [0, 6 + (n % 3)],
    [9 + (n % 2), 13],
    [14, 18 + (n % 4)],
    [22 - (n % 2), 24],
  ];
  const { start: dayStart } = bangkokDayRange(date);
  const now = Date.now();
  return hours
    .map(([from, to]) => {
      const s = dayStart.getTime() + from * 3600_000;
      const e = Math.min(dayStart.getTime() + to * 3600_000, now);
      return { start: new Date(s).toISOString(), duration: (e - s) / 1000 };
    })
    .filter((span) => span.duration > 0);
}
