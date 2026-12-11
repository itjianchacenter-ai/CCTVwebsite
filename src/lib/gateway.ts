import "server-only";
import { getConfig } from "./config";

export type GatewayHealth = {
  mode: "mock" | "live";
  configured: boolean;
  reachable: boolean;
  latencyMs: number | null;
  error?: string;
  checkedAt: string;
};

/**
 * ตรวจว่า server เข้าถึง stream gateway ในเครือข่าย VPN ได้หรือไม่
 * (ถ้าเข้าไม่ได้ ส่วนใหญ่คือ VPN หลุด หรือ route ไปยัง subnet กล้องไม่ถูกต้อง)
 */
export async function checkGateway(): Promise<GatewayHealth> {
  const { mode, gatewayUrl } = getConfig();
  const checkedAt = new Date().toISOString();

  if (mode === "mock") {
    return { mode, configured: false, reachable: true, latencyMs: 0, checkedAt };
  }
  if (!gatewayUrl) {
    return { mode, configured: false, reachable: false, latencyMs: null, error: "ยังไม่ได้ตั้งค่า STREAM_GATEWAY_URL", checkedAt };
  }

  const started = Date.now();
  try {
    // ได้ status อะไรกลับมาก็ถือว่าเชื่อมต่อถึง (แม้จะเป็น 404) เพราะแปลว่าเครือข่ายไปถึงแล้ว
    await fetch(gatewayUrl, { method: "GET", cache: "no-store", signal: AbortSignal.timeout(3000) });
    return { mode, configured: true, reachable: true, latencyMs: Date.now() - started, checkedAt };
  } catch (err) {
    const error = err instanceof Error && err.name === "TimeoutError" ? "หมดเวลาเชื่อมต่อ (VPN อาจหลุด)" : "เชื่อมต่อ gateway ไม่ได้";
    return { mode, configured: true, reachable: false, latencyMs: null, error, checkedAt };
  }
}
