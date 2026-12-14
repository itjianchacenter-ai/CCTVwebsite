/** รันครั้งเดียวตอน server เปิด: เริ่มตัวเฝ้าสถานะ VPN/กล้องรายสาขา (เฉพาะ Node runtime และไม่ใช่ตอน build) */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build") return;
  const { startMonitor } = await import("./lib/monitor");
  startMonitor();
}
