import { getAlerts } from "@/lib/monitor";

/** สาขา/กล้อง/เครื่องบันทึกที่หลุดอยู่ตอนนี้ (การ์ดแจ้งเตือนบนหน้าเว็บเรียกซ้ำเป็นระยะ) */
export async function GET() {
  return Response.json(getAlerts(), { headers: { "Cache-Control": "no-store" } });
}
