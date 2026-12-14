import { getStatus } from "@/lib/monitor";

/** สถานะ VPN/กล้องรายสาขา (หน้าเว็บเรียกซ้ำเป็นระยะเพื่ออัปเดตเอง) */
export async function GET() {
  return Response.json(await getStatus(), { headers: { "Cache-Control": "no-store" } });
}
