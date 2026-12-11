/**
 * รายการกล้อง: แก้ไฟล์นี้ให้ตรงกับระบบจริง (ต้องตรงกับ paths ใน gateway/mediamtx.yml)
 *
 * - ip เป็น IP ภายในสาขา เข้าถึงได้ผ่าน VPN เท่านั้น (ควรจอง IP ไว้ใน DHCP ของ router)
 * - streamPath    = path บน MediaMTX ของภาพหลัก (Tapo: rtsp://.../stream1, 2K)
 * - subStreamPath = path ของภาพย่อย (Tapo: rtsp://.../stream2, ความละเอียดต่ำ) ใช้ใน grid
 *   เช่น STREAM_GATEWAY_URL=http://127.0.0.1:8888 และ streamPath=cam-01
 *   จะได้ HLS ที่ http://127.0.0.1:8888/cam-01/index.m3u8
 * - snapshotUrl ไม่ต้องใส่สำหรับ Tapo (กล้องไม่มี URL ภาพนิ่ง)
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
  subStreamPath?: string;
  snapshotUrl?: string;
  /** สถานะตัวอย่าง: ในโหมด live ควรแทนด้วยผลตรวจจริงจาก gateway/NVR */
  status: CameraStatus;
  recording: boolean;
};

export const cameras: Camera[] = [
  { id: "cam-01", name: "ประตูหน้า", site: "สำนักงานใหญ่", location: "ทางเข้าหลัก", ip: "10.10.1.21", model: "Tapo C520WS", resolution: "2560×1440", streamPath: "cam-01", subStreamPath: "cam-01-sub", status: "online", recording: true },
  { id: "cam-02", name: "ล็อบบี้", site: "สำนักงานใหญ่", location: "ชั้น 1", ip: "10.10.1.22", model: "Tapo C520WS", resolution: "2560×1440", streamPath: "cam-02", subStreamPath: "cam-02-sub", status: "online", recording: true },
  { id: "cam-03", name: "ลานจอดรถ A", site: "สำนักงานใหญ่", location: "ลานจอดด้านหน้า", ip: "10.10.1.23", model: "Tapo C520WS", resolution: "2560×1440", streamPath: "cam-03", subStreamPath: "cam-03-sub", status: "online", recording: true },
  { id: "cam-04", name: "ลานจอดรถ B", site: "สำนักงานใหญ่", location: "ลานจอดด้านหลัง", ip: "10.10.1.24", model: "Tapo C520WS", resolution: "2560×1440", streamPath: "cam-04", subStreamPath: "cam-04-sub", status: "offline", recording: false },
  { id: "cam-05", name: "ห้องเซิร์ฟเวอร์", site: "สำนักงานใหญ่", location: "ชั้น 2", ip: "10.10.1.25", model: "Tapo C520WS", resolution: "2560×1440", streamPath: "cam-05", subStreamPath: "cam-05-sub", status: "online", recording: true },
  { id: "cam-06", name: "คลังสินค้า โซน 1", site: "คลังสินค้า", location: "ประตูรับสินค้า", ip: "10.20.1.11", model: "Tapo C520WS", resolution: "2560×1440", streamPath: "cam-06", subStreamPath: "cam-06-sub", status: "online", recording: true },
  { id: "cam-07", name: "คลังสินค้า โซน 2", site: "คลังสินค้า", location: "ชั้นวางสินค้า", ip: "10.20.1.12", model: "Tapo C520WS", resolution: "2560×1440", streamPath: "cam-07", subStreamPath: "cam-07-sub", status: "online", recording: true },
  { id: "cam-08", name: "ท่าขนส่ง", site: "คลังสินค้า", location: "Loading dock", ip: "10.20.1.13", model: "Tapo C520WS", resolution: "2560×1440", streamPath: "cam-08", subStreamPath: "cam-08-sub", status: "online", recording: false },
  { id: "cam-09", name: "หน้าร้าน", site: "สาขา 1", location: "เคาน์เตอร์", ip: "10.30.1.11", model: "Tapo C520WS", resolution: "2560×1440", streamPath: "cam-09", subStreamPath: "cam-09-sub", status: "online", recording: true },
  { id: "cam-10", name: "ทางเข้าร้าน", site: "สาขา 1", location: "ประตูหน้า", ip: "10.30.1.12", model: "Tapo C520WS", resolution: "2560×1440", streamPath: "cam-10", subStreamPath: "cam-10-sub", status: "offline", recording: false },
];
