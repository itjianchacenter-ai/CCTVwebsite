# CCTVwebsite

CCTV platform Jiancha: เว็บสำหรับดูกล้องวงจรปิด สร้างด้วย Next.js 16 (App Router), React 19, TypeScript และ Tailwind CSS v4

## เริ่มต้นใช้งาน

```bash
npm install
cp .env.example .env.local   # แก้ค่าตามระบบจริง
npm run dev                  # http://localhost:3000
```

ตอนรันแบบ dev ถ้าไม่ได้ตั้งค่าบัญชีไว้ จะ login ด้วย `admin` / `admin` ได้
ส่วนตอนใช้งานจริง (`npm run build && npm start`) **ต้อง**ตั้ง `ADMIN_USERNAME`, `ADMIN_PASSWORD` และ `SESSION_SECRET`

## หน้าเว็บ

| Path | หน้า |
| --- | --- |
| `/login` | เข้าสู่ระบบ |
| `/` | ภาพรวม: สถานะ VPN, จำนวนกล้อง, เหตุการณ์ล่าสุด |
| `/live` | ดูสดแบบ grid 1/4/9/16 ช่อง กรองตามสถานที่ได้ |
| `/cameras`, `/cameras/[id]` | รายการกล้องและรายละเอียดของแต่ละตัว |
| `/playback` | ดูย้อนหลัง: เลือกกล้องและวันที่ พร้อมไทม์ไลน์การบันทึก |
| `/events` | เหตุการณ์และการแจ้งเตือน |
| `/settings` | ค่าระบบและวิธีเชื่อมต่อ VPN |

## การเชื่อมต่อกล้องผ่าน VPN

```
 Browser ──HTTPS──▶ Next.js server ──VPN──▶ Stream gateway ──RTSP──▶ กล้อง / NVR
 (ที่ไหนก็ได้)       (ต่อ VPN อยู่)          (MediaMTX/go2rtc)
```

- กล้องอยู่ในเครือข่ายภายใน ซึ่งเข้าถึงได้ผ่าน VPN เท่านั้น
- **ตัว server ที่รัน Next.js เป็นเครื่องที่ต่อ VPN** แล้วทำหน้าที่ส่งภาพต่อให้ browser
  ผู้ใช้จึงไม่ต้องต่อ VPN และ IP ภายในก็ไม่หลุดออกไปถึง browser
- browser เล่น RTSP ตรง ๆ ไม่ได้ จึงต้องมี stream gateway คอยแปลงเป็น HLS
  เช่น [MediaMTX](https://github.com/bluenviron/mediamtx) หรือ [go2rtc](https://github.com/AlexxIT/go2rtc)

ขั้นตอนตั้งค่า:

1. ต่อ VPN จากเครื่อง server เข้าเครือข่ายกล้อง (WireGuard / OpenVPN / site-to-site) และตรวจว่า ping IP กล้องได้
2. ติดตั้ง MediaMTX แล้วตั้ง path ของแต่ละกล้อง ดูหัวข้อ [ตั้งค่ากล้อง Tapo C520WS](#ตั้งค่ากล้อง-tapo-c520ws)
3. แก้รายการกล้องใน `src/config/cameras.ts` ให้ `streamPath` และ `subStreamPath` ตรงกับ path บน MediaMTX
4. ตั้งค่าใน `.env.local`:
   ```
   CCTV_MODE=live
   STREAM_GATEWAY_URL=http://127.0.0.1:8888
   ```
5. restart server แล้วดูมุมบนซ้ายของเว็บ ต้องขึ้นสถานะ "VPN เชื่อมต่อแล้ว"

ค่าเริ่มต้นคือ `CCTV_MODE=mock` ซึ่งใช้ภาพจำลอง จึงพัฒนาหน้าเว็บได้โดยไม่ต้องต่อ VPN

## ตั้งค่ากล้อง Tapo C520WS

1. **เปิด RTSP:** ในแอป Tapo เลือกกล้อง → ⚙ ตั้งค่า → ขั้นสูง (Advanced Settings) → **บัญชีกล้อง (Camera Account)**
   สร้าง username/password แยกจากบัญชี TP-Link ใช้ชุดเดียวกันทุกตัวหรือแยกรายตัวก็ได้
2. **จอง IP:** ที่ router ของสาขา ตั้ง DHCP reservation ให้กล้องแต่ละตัวได้ IP เดิมเสมอ
3. **URL ของกล้อง:**
   - ภาพหลัก 2K: `rtsp://USER:PASS@IP:554/stream1`
   - ภาพย่อย ความละเอียดต่ำ: `rtsp://USER:PASS@IP:554/stream2`
4. **ทดสอบจากเครื่อง server** หลังต่อ VPN แล้ว:
   ```bash
   ffprobe -rtsp_transport tcp "rtsp://USER:PASS@10.30.1.11:554/stream2"
   ```
5. **ข้อควรระวัง:**
   - ถ้าเปิด "โหมดส่วนตัว (Privacy Mode)" กล้องจะไม่ส่งภาพ
   - Tapo รับการดึงสตรีมพร้อมกันได้จำกัด จึงให้ MediaMTX เป็นตัวดึงภาพจากกล้องแค่ครั้งเดียว แล้วแจกต่อให้ผู้ใช้ทุกคน

### MediaMTX (stream gateway)

```bash
cp gateway/mediamtx.example.yml gateway/mediamtx.yml   # ใส่รหัสกล้องจริง (ไฟล์นี้ไม่ขึ้น git)
docker run -d --name mediamtx --restart unless-stopped --network host \
  -v $PWD/gateway/mediamtx.yml:/mediamtx.yml bluenviron/mediamtx
```

แล้วตั้ง `STREAM_GATEWAY_URL=http://127.0.0.1:8888` ใน `.env.local` (กรณีรันบนเครื่องเดียวกับเว็บ)

การใช้ upload ของสาขา:
- **grid หลายช่องและหน้าภาพรวม:** ใช้ภาพย่อย `stream2` ใช้ upload น้อย
- **ดูกล้องเดี่ยวหรือหน้ารายละเอียด:** ใช้ภาพหลัก `stream1` (2K) ประมาณ 2–4 Mbps ต่อกล้อง
- **ไม่มีใครเปิดดู:** MediaMTX ไม่ดึงภาพจากกล้องเลย (`sourceOnDemand`) จึงไม่กิน upload

### การบันทึกภาพ (ต้องเลือกแบบใดแบบหนึ่ง)

| แบบ | ข้อดี | ข้อเสีย |
| --- | --- | --- |
| microSD ในกล้อง (ค่าเริ่มต้นของ Tapo) | ไม่กิน upload | ดูย้อนหลังได้ผ่านแอป Tapo เท่านั้น เปิดจากเว็บนี้ไม่ได้ |
| บันทึกที่ server กลางด้วย MediaMTX (`record: true`) | ดูย้อนหลังจากเว็บได้ | กิน upload ของสาขาตลอด 24 ชม. และต้องมีพื้นที่ดิสก์ |

## API (ต้อง login ก่อน)

| Endpoint | ทำอะไร |
| --- | --- |
| `GET /api/health` | ตรวจว่า server เข้าถึง gateway ผ่าน VPN ได้หรือไม่ |
| `GET /api/cameras` | รายการกล้อง (ไม่มี IP ภายใน) |
| `GET /api/cameras/[id]/snapshot` | ภาพนิ่งล่าสุด |
| `GET /api/stream/[id]/main/index.m3u8` | สตรีม HLS ภาพหลัก (ใช้ `/sub/` สำหรับภาพย่อย) |

## โครงสร้างโปรเจกต์

```
src/
  proxy.ts                 ตรวจ session ก่อนเข้าทุกหน้า (Next 16 ใช้ proxy.ts แทน middleware)
  config/cameras.ts        รายการกล้อง ← แก้ตรงนี้
  lib/                     config, session, gateway health, ข้อมูลกล้อง/เหตุการณ์
  components/              sidebar, สถานะ VPN, ตัวเล่น HLS, live grid
  app/(app)/...            หน้าที่ต้อง login
  app/login/               หน้า login
  app/api/...              API และตัว proxy สตรีม
gateway/
  mediamtx.example.yml     ตัวอย่าง config MediaMTX สำหรับ Tapo
```

## สิ่งที่ยังต้องทำต่อ

- [ ] ดึงสถานะกล้อง (online/offline) จริงจาก MediaMTX API แทนค่าใน config
- [ ] ดึงเหตุการณ์จาก NVR/VMS หรือฐานข้อมูลแทนข้อมูลตัวอย่างใน `src/lib/events.ts`
- [ ] หน้าดูย้อนหลัง: เชื่อม playback API ของ MediaMTX (ถ้าเลือกบันทึกที่ server กลาง)
- [ ] รองรับผู้ใช้หลายคนและกำหนดสิทธิ์ได้ (ตอนนี้มีบัญชีผู้ดูแลบัญชีเดียวจาก env)
