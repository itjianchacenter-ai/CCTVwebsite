/**
 * รายการกล้อง: แก้ไฟล์นี้ให้ตรงกับระบบจริง
 *
 * - ip / snapshotUrl เป็นที่อยู่ภายในเครือข่าย VPN ซึ่ง browser เข้าไม่ถึง
 *   ฝั่ง server ของ Next.js จะไปดึงให้แล้วส่งต่อผ่าน /api/...
 * - streamPath คือชื่อ path ของกล้องบน stream gateway (MediaMTX/go2rtc)
 *   เช่น STREAM_GATEWAY_URL=http://10.8.0.10:8888 และ streamPath=front-gate
 *   จะได้ HLS ที่ http://10.8.0.10:8888/front-gate/index.m3u8
 */
export type CameraStatus = "online" | "offline";

export type Camera = {
  id: string;
  name: string;
  site: string;
  location: string;
  ip: string;
  model: string;
  resolution: string;
  streamPath: string;
  snapshotUrl?: string;
  /** สถานะตัวอย่าง: ในโหมด live ควรแทนด้วยผลตรวจจริงจาก gateway/NVR */
  status: CameraStatus;
  recording: boolean;
};

export const cameras: Camera[] = [
  { id: "cam-01", name: "ประตูหน้า", site: "สำนักงานใหญ่", location: "ทางเข้าหลัก", ip: "10.10.1.21", model: "IP Bullet 4MP", resolution: "2560×1440", streamPath: "cam-01", status: "online", recording: true },
  { id: "cam-02", name: "ล็อบบี้", site: "สำนักงานใหญ่", location: "ชั้น 1", ip: "10.10.1.22", model: "IP Dome 4MP", resolution: "2560×1440", streamPath: "cam-02", status: "online", recording: true },
  { id: "cam-03", name: "ลานจอดรถ A", site: "สำนักงานใหญ่", location: "ลานจอดด้านหน้า", ip: "10.10.1.23", model: "IP Bullet 8MP", resolution: "3840×2160", streamPath: "cam-03", status: "online", recording: true },
  { id: "cam-04", name: "ลานจอดรถ B", site: "สำนักงานใหญ่", location: "ลานจอดด้านหลัง", ip: "10.10.1.24", model: "IP Bullet 4MP", resolution: "2560×1440", streamPath: "cam-04", status: "offline", recording: false },
  { id: "cam-05", name: "ห้องเซิร์ฟเวอร์", site: "สำนักงานใหญ่", location: "ชั้น 2", ip: "10.10.1.25", model: "IP Dome 2MP", resolution: "1920×1080", streamPath: "cam-05", status: "online", recording: true },
  { id: "cam-06", name: "คลังสินค้า โซน 1", site: "คลังสินค้า", location: "ประตูรับสินค้า", ip: "10.20.1.11", model: "IP Bullet 4MP", resolution: "2560×1440", streamPath: "cam-06", status: "online", recording: true },
  { id: "cam-07", name: "คลังสินค้า โซน 2", site: "คลังสินค้า", location: "ชั้นวางสินค้า", ip: "10.20.1.12", model: "IP Dome 4MP", resolution: "2560×1440", streamPath: "cam-07", status: "online", recording: true },
  { id: "cam-08", name: "ท่าขนส่ง", site: "คลังสินค้า", location: "Loading dock", ip: "10.20.1.13", model: "IP PTZ 4MP", resolution: "2560×1440", streamPath: "cam-08", status: "online", recording: false },
  { id: "cam-09", name: "หน้าร้าน", site: "สาขา 1", location: "เคาน์เตอร์", ip: "10.30.1.11", model: "IP Dome 2MP", resolution: "1920×1080", streamPath: "cam-09", status: "online", recording: true },
  { id: "cam-10", name: "ทางเข้าร้าน", site: "สาขา 1", location: "ประตูหน้า", ip: "10.30.1.12", model: "IP Bullet 2MP", resolution: "1920×1080", streamPath: "cam-10", status: "offline", recording: false },
];
