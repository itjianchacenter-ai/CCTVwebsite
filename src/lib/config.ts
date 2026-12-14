import "server-only";
import { connection } from "next/server";

export type CctvMode = "mock" | "live";

/** อ่านค่าคอนฟิกจาก environment (ฝั่ง server เท่านั้น) */
export function getConfig() {
  const mode: CctvMode = process.env.CCTV_MODE === "live" ? "live" : "mock";
  const gatewayUrl = process.env.STREAM_GATEWAY_URL?.trim().replace(/\/+$/, "") || null;
  const playbackUrl = process.env.PLAYBACK_URL?.trim().replace(/\/+$/, "") || null;
  /** หน้า metrics ของ MediaMTX (อ่านอย่างเดียว): ใช้ดูว่ากล้องตัวไหนมีสัญญาณเข้ามา */
  const metricsUrl = process.env.GATEWAY_METRICS_URL?.trim().replace(/\/+$/, "") || null;
  return { mode, gatewayUrl, playbackUrl, metricsUrl };
}

/**
 * ใช้ใน Server Component: อ่านค่าตอน request (ไม่ฝังค่าไว้ตอน build)
 * จึงเปลี่ยน .env แล้ว restart server ได้เลยโดยไม่ต้อง build ใหม่
 * ต้องเรียกภายใน <Suspense>
 */
export async function getRuntimeConfig() {
  await connection();
  return getConfig();
}
