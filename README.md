# CCTVwebsite

CCTV platform Jiancha: เว็บสำหรับดูกล้องวงจรปิด สร้างด้วย Next.js 16 (App Router), React 19, TypeScript และ Tailwind CSS v4

## เริ่มต้นใช้งาน

```bash
npm install
cp .env.example .env.local   # แก้ค่าตามระบบจริง
npm run dev                  # http://localhost:3000
```

เปิดเว็บครั้งแรกจะเจอหน้า **ตั้งค่าครั้งแรก** ให้สร้างบัญชีผู้ดูแล (ชื่อผู้ใช้ + รหัสผ่าน) ในเบราว์เซอร์ได้เลย ไม่ต้องแก้ไฟล์ `.env`

## บัญชีผู้ใช้ (หลังบ้าน)

จัดการทั้งหมดได้ที่หน้า **ตั้งค่า** ของเว็บ:

- **บัญชีของฉัน**: เปลี่ยนรหัสผ่านของตัวเอง (เครื่องอื่นที่ login ค้างไว้จะหลุดทันที)
- **ผู้ใช้** (เฉพาะผู้ดูแล): เพิ่มผู้ใช้, ตั้งรหัสผ่านใหม่ให้คนอื่น, ลบผู้ใช้
- สิทธิ์มี 3 แบบ:
  - **ผู้ดูแล**: จัดการผู้ใช้ได้
  - **ผู้ดู**: ดูกล้องสด/ย้อนหลังได้อย่างเดียว (ผู้ดูแลและผู้ดูต้อง login ใหม่ทุก 12 ชั่วโมง)
  - **จอมอนิเตอร์**: ดูได้เหมือนผู้ดู แต่ใช้กับจอที่เปิดค้างตลอด: login อยู่ได้ 30 วันและต่ออายุเองทุกวันที่ยังเปิดใช้งาน
    จึงไม่เด้งไปหน้า login ถ้าต้องการให้หลุด ให้ผู้ดูแลตั้งรหัสผ่านใหม่หรือลบบัญชีนั้น

ข้อมูลบัญชีเก็บในโฟลเดอร์ `CCTV_DATA_DIR` (ค่าเริ่มต้น `.data/`; ใน Docker คือ volume `cctv_data` ที่ mount เป็น `/data`):
`users.json` (รหัสผ่านเก็บเป็น hash ด้วย scrypt) และ `session-secret` (คีย์เซ็น cookie ที่ระบบสร้างเอง)
**สำรองโฟลเดอร์นี้ไว้ด้วย** และอย่าลบ volume ถ้าไม่อยากตั้งบัญชีใหม่ทั้งหมด

หลัง deploy ครั้งแรกให้เปิดเว็บแล้วสร้างบัญชีผู้ดูแล**ทันที** เพราะหน้าตั้งค่าครั้งแรกเปิดให้คนแรกที่เข้ามาสร้างได้ (เมื่อมีบัญชีแล้วหน้านี้จะปิดเอง)

**ลืมรหัสผ่านผู้ดูแล** (ไม่มีผู้ดูแลคนอื่นช่วยตั้งให้): ใส่บัญชีกู้ระบบใน `.env.local` โดยใช้**ชื่อที่ยังไม่มีในระบบ**

```bash
ADMIN_USERNAME=rescue
ADMIN_PASSWORD=<รหัสผ่านชั่วคราว>
```

restart เว็บ → login ด้วยบัญชีนี้ → ไปหน้า ตั้งค่า ตั้งรหัสผ่านใหม่ให้บัญชีเดิม → ลบ 2 บรรทัดนั้นออกแล้ว restart อีกครั้ง

`SESSION_SECRET` ไม่ต้องตั้งก็ได้ (ระบบสร้างเอง) ตั้งเฉพาะเมื่ออยากกำหนดคีย์เอง

## หน้าเว็บ

| Path | หน้า |
| --- | --- |
| `/setup` | ตั้งค่าครั้งแรก: สร้างบัญชีผู้ดูแล (เปิดได้เฉพาะตอนยังไม่มีบัญชี) |
| `/login` | เข้าสู่ระบบ |
| `/` | ภาพรวม: สถานะ VPN, จำนวนกล้อง, เหตุการณ์ล่าสุด |
| `/live` | ดูสดแบบ grid 1/4/9/16 ช่อง กรองตามสถานที่ได้ มี "โหมดจอมอนิเตอร์" (เต็มจอ ไม่มีเมนู; มุมมองเก็บใน URL) |
| `/cameras`, `/cameras/[id]` | รายการกล้องและรายละเอียดของแต่ละตัว |
| `/playback` | ดูย้อนหลัง: เลือกกล้องและวันที่ คลิกไทม์ไลน์เพื่อเล่นภาพที่บันทึกไว้ |
| `/branches` | สถานะสาขา: VPN ของแต่ละสาขาต่ออยู่ไหม กล้องตัวไหนไม่มีสัญญาณ หลุดมานานเท่าไร (อัปเดตเอง) |
| `/events` | เหตุการณ์: สาขา/กล้องที่หลุดและกลับมาเชื่อมต่อ |
| `/settings` | บัญชีของฉัน, จัดการผู้ใช้และการแจ้งเตือน (ผู้ดูแล), ค่าระบบและวิธีเชื่อมต่อ VPN |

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
3. กรอกข้อมูลกล้องใน `data/cameras.csv` แล้วรัน `npm run gen:cameras` (ดูหัวข้อ [แผน IP และรายการกล้อง](#แผน-ip-และรายการกล้อง-csv))
4. ตั้งค่าใน `.env.local`:
   ```
   CCTV_MODE=live
   STREAM_GATEWAY_URL=http://127.0.0.1:8888
   PLAYBACK_URL=http://127.0.0.1:9996
   GATEWAY_METRICS_URL=http://127.0.0.1:9998
   ```
5. restart server แล้วดูมุมบนซ้ายของเว็บ ต้องขึ้นสถานะ "VPN เชื่อมต่อแล้ว"

ค่าเริ่มต้นคือ `CCTV_MODE=mock` ซึ่งใช้ภาพจำลอง จึงพัฒนาหน้าเว็บได้โดยไม่ต้องต่อ VPN

## สถานะสาขา (VPN) และเหตุการณ์

เว็บเฝ้าสถานะเองทุก 30 วินาที โดยถามเครื่องบันทึก (หน้า metrics ของ MediaMTX, `GATEWAY_METRICS_URL`) ว่ากล้องตัวไหนมีภาพเข้ามา
กล้องที่ตั้งให้บันทึกจะถูกดึงภาพตลอดเวลา จึงใช้บอกสถานะได้:

| สถานะสาขา | ความหมาย |
| --- | --- |
| ปกติ | กล้องทุกตัวมีสัญญาณ |
| บางกล้องไม่มีสัญญาณ | VPN ยังต่ออยู่ ปัญหาอยู่ที่กล้อง/สาย/ไฟของกล้องตัวนั้น |
| ติดต่อไม่ได้ทั้งสาขา | ไม่มีสัญญาณเลย: VPN หรือเน็ตของสาขาหลุด หรือไฟดับ (ระบบแยก 3 สาเหตุนี้ไม่ได้) |
| ยังไม่มีข้อมูล | สาขาที่ไม่มีกล้องตั้งให้บันทึก (`record=no` ดึงภาพเฉพาะตอนมีคนดู จึงเฝ้าไม่ได้) |

- สถานะต้องเปลี่ยนติดกัน 2 รอบ (ราว 1 นาที) จึงนับว่าเปลี่ยนจริง กันสัญญาณกระตุกชั่วครู่
- ทุกครั้งที่สาขาหรือกล้องหลุด/กลับมา จะบันทึกลงหน้า **เหตุการณ์** พร้อมระยะเวลาที่หลุด
  (ถ้าหลุดทั้งสาขาจะบันทึกเป็นเหตุการณ์ของสาขา 1 รายการ ไม่แตกเป็นรายกล้อง)
- ถ้าเว็บติดต่อเครื่องบันทึกไม่ได้ (เช่น อุโมงค์ droplet ↔ สำนักงานใหญ่หลุด) จะแจ้งแยกต่างหาก และคงสถานะล่าสุดไว้
- ประวัติเก็บใน `CCTV_DATA_DIR` (`status.json`, `events.json` เก็บ 5,000 รายการล่าสุด) เว็บบน droplet กับเว็บในสำนักงานใหญ่เก็บแยกกัน
- โหมด `mock` แสดงข้อมูลตัวอย่าง

## แจ้งเตือนเมื่อสาขาหลุด

ตั้งได้ที่หน้า **ตั้งค่า → แจ้งเตือนเมื่อสาขาหลุด** (เฉพาะผู้ดูแล) ไม่ต้องแก้ไฟล์ `.env`

**แจ้งอะไรบ้าง:** สาขาติดต่อไม่ได้ทั้งสาขา และเว็บติดต่อเครื่องบันทึกไม่ได้ (เลือกเพิ่มกล้องเดี่ยวที่ไม่มีสัญญาณได้)
- แจ้งเมื่อหลุด**นานเกินเวลาที่ตั้ง** (ค่าเริ่มต้น 5 นาที) สัญญาณ 4G ที่กระตุกแล้วกลับมาเองจะไม่ถูกแจ้ง
- แจ้งอีกครั้งเมื่อกลับมา พร้อมระยะเวลาที่หลุด (ปิดได้)
- หลายสาขาหลุดพร้อมกัน (เช่น เน็ตสำนักงานใหญ่ล่ม) รวมเป็นรายการ/ข้อความเดียว
- ระหว่างที่เว็บติดต่อเครื่องบันทึกไม่ได้ จะไม่แจ้งรายสาขา เพราะไม่ทราบสถานะจริง

**ช่องทาง** (เปิดพร้อมกันได้):

| ช่องทาง | ต้องตั้งอะไร | ข้อจำกัด |
| --- | --- | --- |
| **บนหน้าเว็บ** (ค่าเริ่มต้น เปิดอยู่แล้ว) | ไม่ต้องตั้ง | ต้องมีหน้าเว็บเปิดอยู่จึงจะเห็น เหมาะกับจอมอนิเตอร์ที่เปิดค้าง |
| Telegram | Bot token + Chat ID | ฟรี ไม่จำกัดจำนวนข้อความ รู้ได้แม้ไม่ได้เปิดเว็บ |
| LINE | Channel access token ของ LINE Official Account | แพ็กเกจฟรีราว 300 ข้อความ/เดือน นับตามจำนวนผู้รับ |

**บนหน้าเว็บ:** ทุกหน้า (รวมโหมดจอมอนิเตอร์) จะขึ้นการ์ดแดงมุมล่างขวาพร้อมเสียงเตือน และมีตัวเลขที่ปุ่มกระดิ่งมุมบนขวา
กด **รับทราบ** เพื่อซ่อนการ์ดจนกว่าจะมีรายการใหม่ เสียงและการรับทราบเก็บแยกแต่ละเครื่อง
- เบราว์เซอร์จะยอมเล่นเสียงหลังมีการคลิกบนหน้าอย่างน้อย 1 ครั้ง จอมอนิเตอร์ที่เปิดเองโดยไม่มีใครแตะ
  ให้คลิก 1 ครั้งหลังเปิด หรือเปิด Chrome ด้วย `--autoplay-policy=no-user-gesture-required`
- "แจ้งเตือนของเบราว์เซอร์" (ป๊อปอัปของระบบ) ใช้ได้เฉพาะเว็บที่เป็น HTTPS และต้องเปิดแท็บเว็บค้างไว้

**Telegram:** สร้างบอทกับ @BotFather (`/newbot`) → ใส่ token → เพิ่มบอทเข้ากลุ่มแล้วพิมพ์ข้อความ 1 ครั้ง →
กด "ค้นหา Chat ID" แล้วเลือกกลุ่ม → กด "บันทึกและส่งข้อความทดสอบ"

**LINE:** LINE Notify ปิดบริการแล้ว (มี.ค. 2025) จึงใช้ Messaging API ของ LINE Official Account:
ออก Channel access token (long-lived) ที่ developers.line.biz → ให้ผู้รับเพิ่มบัญชีเป็นเพื่อน →
เว้นช่อง "ส่งถึง" ว่างเพื่อส่งถึงเพื่อนทุกคน หรือใส่ user/group ID → ผลทดสอบจะบอกจำนวนข้อความที่ใช้ไปในเดือนนี้

ข้อควรรู้:
- token เก็บในไฟล์ `notify.json` ใน `CCTV_DATA_DIR` (สิทธิ์ 0600) และไม่ถูกส่งกลับมาที่เบราว์เซอร์
- เครื่องที่รันเว็บต้องออกอินเทอร์เน็ตไปที่ `api.telegram.org` / `api.line.me` ได้
- ถ้าส่งไม่ผ่านเพราะเครือข่าย จะลองใหม่ในรอบถัดไป (ไม่เกิน 6 ครั้ง) ผลการส่งครั้งล่าสุดดูได้ในหน้าตั้งค่า
- เว็บบน droplet กับเว็บในสำนักงานใหญ่ตั้งค่าแยกกัน **ตั้ง Telegram/LINE ที่ชุดเดียว** (แนะนำ droplet) ไม่งั้นจะได้ข้อความซ้ำ
- โหมด `mock` ไม่มีการเฝ้าสถานะจริง: การ์ดบนหน้าเว็บแสดงสาขาตัวอย่าง และส่งได้เฉพาะข้อความทดสอบ

## แผน IP และรายการกล้อง (CSV)

ข้อมูลกล้องทั้งหมดอยู่ในไฟล์ CSV 2 ไฟล์ เปิดแก้ด้วย Excel หรือ Google Sheets ได้ (ตอนบันทึกให้เลือก **CSV UTF-8**)

| ไฟล์ | เนื้อหา |
| --- | --- |
| `data/sites.csv` | แผน IP ของแต่ละสาขา: สำนักงานใหญ่ + สาขา S01–S66 ใช้ตั้งค่า router |
| `data/cameras.csv` | กล้องทุกตัว: รหัส, สาขา, ชื่อ, ตำแหน่ง, IP, MAC, รุ่น, เปิดใช้, บันทึก |

**แผน IP ที่ใช้** (ตามเครือข่ายจริง: FortiGate ที่สำนักงานใหญ่ + 4G router ที่สาขา ต่อกันด้วย IPsec VPN):

| วง | ใช้กับ |
| --- | --- |
| `192.168.40.0/24` | สำนักงานใหญ่ วงกล้อง (`Int-CCTV` / port7 ของ FortiGate, gateway `192.168.40.254`): เครื่องบันทึกและจอมอนิเตอร์อยู่วงนี้ |
| `10.0.N.0/24` | สาขาที่ N เช่น S01 = `10.0.1.0/24`, S66 = `10.0.66.0/24` |
| `10.0.N.254` | 4G router ของสาขา |
| `10.0.N.1`–`.30` | กล้องและเครื่องพิมพ์ (ตั้ง IP ตายตัว) ในไฟล์ตัวอย่างใช้ `.1`–`.10` เป็นกล้อง 01–10 ให้แก้ตาม IP จริง |

ข้อควรระวังของ VPN:

- **แต่ละสาขาต้องใช้ mask `/24` (255.255.255.0)** ทั้งที่ router และกล้อง และ Phase 2 ฝั่งสาขาต้องส่งวงของตัวเอง (`10.0.N.0/24`)
  ถ้าทุกสาขาตั้งเป็น `10.0.0.0/16` เหมือนกัน FortiGate จะแยกไม่ออกว่ากล้องตัวไหนอยู่สาขาไหน (ใช้ได้ทีละสาขา)
  ส่วน address ฝั่ง FortiGate ที่ใช้ใน policy ตั้งเป็น `10.0.0.0/16` (คลุมทุกสาขา) ได้ตามเดิม
- การเข้ารหัส Phase 1 ทั้งสองฝั่งต้องตรงกัน และควรใช้ AES256 / SHA256 / DH group 14 ขึ้นไปถ้า 4G router รองรับ (ไม่ควรใช้ DES)
- เครื่องบันทึกต้องออก internet ได้ (policy จาก `Int-CCTV` ไป WAN): UDP 51820 ไปหา droplet และ HTTPS สำหรับดึง Docker image
- สาขาใช้เน็ต 4G: การบันทึกที่ส่วนกลางใช้ upload ต่อเนื่อง ~7.5 Mbps ต่อสาขา (10 กล้อง) หรือราว 2.4 TB ต่อเดือน
  ต้องเช็กกับผู้ให้บริการว่าแพ็กเกจไม่จำกัดปริมาณ/ไม่ลดความเร็ว และ upload ได้ถึง

**หลังแก้ CSV ให้รัน:**

```bash
npm run gen:cameras             # ตรวจ CSV แล้วสร้าง src/config/cameras.generated.ts + gateway/mediamtx.yml
npm run gen:cameras -- --check  # ตรวจอย่างเดียว ไม่เขียนไฟล์
```

script จะไม่ยอมสร้างไฟล์ และบอกบรรทัดที่ผิด ถ้าเจอปัญหาเหล่านี้:
- IP กล้องซ้ำกัน หรือ IP อยู่นอกวงของสาขา
- IP ชนกับ router หรืออยู่ในช่วง DHCP
- วงของสาขาทับกัน
- รหัสกล้องหรือ MAC ซ้ำ
- รหัสสาขาที่ไม่มีอยู่ใน sites.csv

นอกจากนี้ script จะสรุปประมาณการ upload, bandwidth และดิสก์ของทั้งระบบให้ด้วย

- `enabled=no`: ยังไม่ติดตั้ง ไม่แสดงในเว็บและไม่ดึงภาพ
- `record=sub` (ค่าเริ่มต้น): บันทึกภาพ 720p ที่ server กลาง
- `record=main`: บันทึกภาพ 2K สำหรับกล้องจุดสำคัญ
- `record=no`: ดูสดได้ แต่ไม่บันทึก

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

### MediaMTX (stream gateway + บันทึกภาพ)

```bash
TAPO_USER=... TAPO_PASSWORD=... npm run gen:cameras   # สร้าง gateway/mediamtx.yml (ไฟล์นี้ไม่ขึ้น git)
mkdir -p recordings
docker run -d --name mediamtx --restart unless-stopped --network host \
  -v $PWD/gateway/mediamtx.yml:/mediamtx.yml -v $PWD/recordings:/recordings bluenviron/mediamtx
```

แล้วตั้งค่าใน `.env.local` (กรณีรันบนเครื่องเดียวกับเว็บ):

```
STREAM_GATEWAY_URL=http://127.0.0.1:8888   # ดูสด (HLS)
PLAYBACK_URL=http://127.0.0.1:9996         # ดูย้อนหลัง
```

| Stream | ใช้ที่ไหน | การดึงภาพจากกล้อง |
| --- | --- | --- |
| ภาพย่อย `stream2` (720p) | **บันทึกตลอด 24 ชม. ที่ server กลาง**, grid หลายช่อง, หน้าภาพรวม | ดึงตลอดเวลา |
| ภาพหลัก `stream1` (2K) | ดูกล้องเดี่ยว, หน้ารายละเอียด | ดึงเฉพาะตอนมีคนดู |

## การบันทึกภาพที่ server กลาง

MediaMTX บันทึกภาพ **720p (`stream2`)** ของทุกกล้องเป็นไฟล์ fMP4 ชั่วโมงละไฟล์ไว้ที่ `recordings/<กล้อง>-sub/`
แล้วลบไฟล์ที่เก่ากว่า `recordDeleteAfter` (**ตั้งไว้ 60 วัน**) ให้อัตโนมัติ
หน้า "ดูย้อนหลัง" ของเว็บดึงไฟล์เหล่านี้ผ่าน playback API

ถ้ามีกล้องจุดสำคัญที่ต้องการภาพ 2K ให้ใส่ `record=main` ใน `data/cameras.csv` เฉพาะกล้องนั้น
(กล้องตัวนั้นจะใช้ upload และดิสก์มากขึ้นประมาณ 2–3 เท่า)

**ประมาณการทั้งระบบ (660 กล้อง × 720p × 60 วัน)**

ตัวเลขขึ้นกับ bitrate จริงของ stream2 ซึ่งยังต้องวัด:

| bitrate 720p ต่อกล้อง | upload ต่อสาขา (10 กล้อง) | download รวมที่ server กลาง | ดิสก์ 1 กล้อง × 60 วัน | ดิสก์ทั้งระบบ × 60 วัน |
| --- | --- | --- | --- | --- |
| 0.5 Mbps | ~5 Mbps | ~330 Mbps | ~325 GB | ~215 TB |
| 0.75 Mbps | ~7.5 Mbps | ~495 Mbps | ~485 GB | ~320 TB |
| 1 Mbps | ~10 Mbps | ~660 Mbps | ~650 GB | ~430 TB |

สูตร: 1 Mbps ≈ 10.8 GB ต่อวันต่อกล้อง (`npm run gen:cameras` คำนวณให้ทุกครั้งที่รัน แก้ค่า bitrate ได้ที่ `EST_MBPS` ใน script)
ถ้าดิสก์ไม่พอ ให้ลด `recordDeleteAfter` หรือลด bitrate ของ stream2

**วัด bitrate จริง** ก่อนสั่งซื้อดิสก์ ทำได้ 2 วิธี:
- ทดสอบกล้อง 1 ตัวด้วย `ffprobe -rtsp_transport tcp -show_entries format=bit_rate "rtsp://USER:PASS@IP:554/stream2"`
- รัน MediaMTX 1 ชั่วโมงแล้วดู `du -sh recordings/s01-c01-sub` แล้วคูณ 24 จะได้ขนาดต่อวัน

**ข้อแนะนำ:**
- ถ้า VPN หรือเน็ตของสาขาหลุด ภาพช่วงนั้นจะไม่ถึง server กลาง (MediaMTX ต่อใหม่ให้อัตโนมัติเมื่อกลับมา)
  จึงควร**เปิดบันทึกลง microSD ในกล้องไว้ด้วย** เป็นสำรอง (ได้ภาพ 2K ด้วย)
- server กลางต้องมีเน็ตขาเข้าอย่างน้อย 1 Gbps และ router ที่ Hub ต้องรองรับ VPN 66 tunnel พร้อมกัน
- เก็บ `recordings/` ไว้บนดิสก์แยกจากระบบ ใช้ RAID และตั้ง alert เมื่อพื้นที่ใกล้เต็ม

## ติดตั้งจริง แบบแยก 2 เครื่อง: droplet + สำนักงานใหญ่ (ใช้แบบนี้)

`cctv.jianchatea.com` ชี้ไปที่ droplet เดิม `152.42.189.19` (DNS only) ซึ่งรันเว็บอื่นอยู่แล้ว
จึงให้ droplet รันแค่เว็บ ส่วนการดึงภาพ/บันทึกอยู่ที่เครื่องบันทึกสำนักงานใหญ่ ต่อกันด้วย WireGuard

```
 ผู้ใช้ ──HTTPS──► droplet 152.42.189.19                        สำนักงานใหญ่
                   nginx เดิม ─► web (127.0.0.1:3100)          MediaMTX + ดิสก์
                                  │                                ▲
                                  └── WireGuard 10.98.0.1 ◄────── 10.98.0.2 (ต่อออกไปเอง)
                                                                   │ VPN
                                                              สาขา 1–66
```

| เครื่อง | ไฟล์ | รันอะไร |
| --- | --- | --- |
| droplet | `deploy/droplet/` | เว็บ Next.js (port 3100 เปิดเฉพาะในเครื่อง), WireGuard ฝั่งรอรับ, config nginx |
| สำนักงานใหญ่ | `deploy/hq/` | MediaMTX (ดึงภาพ / บันทึก / HLS / playback), WireGuard ฝั่งต่อออก |

- ภาพวิ่งผ่าน tunnel **เฉพาะตอนมีคนเปิดดู** ภาพที่บันทึก 24 ชม. อยู่ที่สำนักงานใหญ่อย่างเดียว
- เครื่องสำนักงานใหญ่ต่อ tunnel ออกไปหา droplet เอง → tunnel นี้ไม่ต้องใช้ fixed IP / port forward
  (แต่ VPN จากสาขายังต้องเข้าที่สำนักงานใหญ่ ดูหัวข้อ VPN)
- `10.98.0.0/30` ใช้เฉพาะ tunnel นี้ ไม่ชนกับแผน IP ของสาขา (`10.0.x.x`) และสำนักงานใหญ่ (`192.168.40.x`)

### 1) WireGuard tunnel

ทั้งสองเครื่อง:

```bash
sudo apt install -y wireguard
```

```bash
wg genkey | sudo tee /etc/wireguard/privatekey | wg pubkey | sudo tee /etc/wireguard/publickey
```

- droplet: คัดลอก `deploy/droplet/wg0.conf.example` เป็น `/etc/wireguard/wg0.conf` ใส่ private key ของ droplet + public key ของสำนักงานใหญ่
- สำนักงานใหญ่: คัดลอก `deploy/hq/wg0.conf.example` เป็น `/etc/wireguard/wg0.conf` ใส่ private key ของตัวเอง + public key ของ droplet

droplet เปิด port ของ WireGuard:

```bash
sudo ufw allow 51820/udp
```

ทั้งสองเครื่อง เปิด tunnel (และเปิดเองทุกครั้งที่บูต):

```bash
sudo systemctl enable --now wg-quick@wg0
```

ทดสอบจาก droplet (ต้องตอบกลับ):

```bash
ping -c 3 10.98.0.2
```

### 2) เครื่องบันทึกที่สำนักงานใหญ่

ตั้งดิสก์ตามหัวข้อ "เครื่องบันทึกที่สำนักงานใหญ่: PC + กล่องดิสก์" ก่อน แล้ว clone repo (ดูข้อ 3) และสร้าง config กล้อง
(ใช้ Node ใน Docker ได้ ไม่ต้องติดตั้ง Node บนเครื่อง):

```bash
docker run --rm -v "$PWD":/app -w /app -e TAPO_USER=... -e TAPO_PASSWORD=... node:22-alpine node scripts/generate-cameras.mjs
```

```bash
RECORDINGS_DIR=/data/recordings docker compose -f deploy/hq/docker-compose.yml up -d --build
```

ให้เข้า port ของ MediaMTX (8888 HLS, 9996 playback, 9998 สถานะกล้อง) ได้เฉพาะจาก tunnel:

```bash
sudo ufw allow in on wg0 to any port 8888,9996,9998 proto tcp
```

MediaMTX เองก็อนุญาตให้อ่านภาพเฉพาะ `10.98.0.1` (droplet) และเครื่องตัวเอง — เครื่องอื่นได้ 401

#### จอมอนิเตอร์ที่สำนักงานใหญ่ (ดูผ่านเครือข่ายภายใน)

compose ชุดนี้รัน**เว็บอีกชุดบนเครื่องบันทึก**ด้วย เครื่องในสำนักงานใหญ่เปิด `http://<IP เครื่องบันทึก>:3000` ได้ตรงๆ
ภาพไม่วิ่งผ่าน droplet → ไม่กินโควตา droplet และไม่ใช้เน็ตขาออก เหมาะกับจอที่เปิดค้างทั้งวัน
(เปลี่ยน port ได้ด้วย `CCTV_PORT=...` หน้าคำสั่ง compose)

ถ้าเปิด ufw ไว้ ให้อนุญาตเครือข่ายภายในเข้า port เว็บ:

```bash
sudo ufw allow from <เครือข่ายสำนักงานใหญ่ เช่น 192.168.1.0/24> to any port 3000 proto tcp
```

ตั้งจอมอนิเตอร์:

1. เปิด `http://<IP เครื่องบันทึก>:3000` ครั้งแรก → สร้างบัญชีผู้ดูแล (บัญชีของเว็บชุดนี้**แยกจาก**เว็บบน droplet)
2. หน้า ตั้งค่า → เพิ่มผู้ใช้ สิทธิ์ **จอมอนิเตอร์** (login ครั้งเดียว อยู่ได้ตลอดที่ยังเปิดใช้งาน)
3. ที่เครื่องจอมอนิเตอร์: login ด้วยบัญชีนั้น → หน้า ดูสด → เลือกจำนวนช่อง/สถานที่ → กด **โหมดจอมอนิเตอร์**
4. ตั้ง URL ที่ได้ (เช่น `/live?grid=16&wall=1`) เป็นหน้าแรกของ browser → เปิดเครื่องใหม่ก็กลับมาที่จอเดิมเอง

ถ้าสัญญาณกล้องหลุด ช่องนั้นจะต่อใหม่เองเรื่อยๆ ไม่ต้องกด refresh
เมื่อมีสาขาหลุด จอนี้จะขึ้นการ์ดแจ้งเตือนพร้อมเสียงเอง (ดูหัวข้อ "แจ้งเตือนเมื่อสาขาหลุด" เรื่องการเปิดเสียงบนจอที่ไม่มีใครแตะ)
เว็บชุดนี้เป็น HTTP ธรรมดา (ไม่มี HTTPS) จึงควรใช้เฉพาะในเครือข่ายภายในที่ไว้ใจได้ และใช้บัญชีผู้ดูแลเท่าที่จำเป็น

### 3) เว็บบน droplet

```bash
git clone https://github.com/itjianchacenter-ai/CCTVwebsite.git && cd CCTVwebsite
```

(ถ้า repo เป็น private ต้อง login GitHub หรือเพิ่ม deploy key ของเครื่องนั้นก่อน)

ไม่ต้องสร้างไฟล์ `.env.local` ก็ได้: compose ตั้ง `CCTV_MODE` / `STREAM_GATEWAY_URL` / `PLAYBACK_URL` ให้แล้ว
และบัญชีผู้ดูแลตั้งจากหน้าเว็บตอนเปิดครั้งแรก (ดูหัวข้อ "บัญชีผู้ใช้")

```bash
docker compose -f deploy/droplet/docker-compose.yml up -d --build
```

เว็บเปิดที่ `127.0.0.1:3100` (droplet นี้มีโปรแกรมอื่นใช้ 3000 อยู่แล้ว) ถ้า 3100 ไม่ว่าง ใส่ `CCTV_PORT=...` หน้าคำสั่ง แล้วแก้ `proxy_pass` ใน `nginx-cctv.conf` ให้ตรงกัน

ถ้ายังไม่มีเครื่องบันทึกที่สำนักงานใหญ่ เปิดเว็บด้วยภาพจำลองไปก่อนได้ (พร้อมแล้วค่อยรันคำสั่งด้านบนใหม่):

```bash
CCTV_MODE=mock docker compose -f deploy/droplet/docker-compose.yml up -d --build
```

ต่อเข้า nginx เดิมของ droplet + ขอ HTTPS:

```bash
sudo cp deploy/droplet/nginx-cctv.conf /etc/nginx/sites-available/cctv
```

```bash
sudo ln -s /etc/nginx/sites-available/cctv /etc/nginx/sites-enabled/cctv
```

```bash
sudo nginx -t && sudo systemctl reload nginx
```

```bash
sudo certbot --nginx -d cctv.jianchatea.com
```

ถ้า droplet ใช้ Caddy แทน nginx ให้เพิ่มใน Caddyfile เดิม:

```
cctv.jianchatea.com {
	reverse_proxy 127.0.0.1:3100 {
		flush_interval -1
	}
}
```

เปิด `https://cctv.jianchatea.com` แล้วดูป้ายมุมบน: **VPN เชื่อมต่อแล้ว** = droplet คุยกับเครื่องสำนักงานใหญ่ผ่าน tunnel ได้

**อัปเดตเว็บ / แก้รายการกล้อง:** แก้ `data/cameras.csv` → push → แล้วรันทั้งสองเครื่อง
(droplet: `git pull && docker compose -f deploy/droplet/docker-compose.yml up -d --build`,
สำนักงานใหญ่: `git pull` → รันคำสั่งสร้าง config ในข้อ 2 → `docker compose -f deploy/hq/docker-compose.yml up -d --build` แล้ว `... restart mediamtx`)

## ติดตั้งจริง แบบเครื่องเดียว (ทางเลือก)

ถ้าเว็บกับเครื่องบันทึกอยู่เครื่องเดียวกัน ใช้ Docker Compose (`docker-compose.yml`) รัน 3 ตัว:

| service | หน้าที่ | เปิดออก internet |
| --- | --- | --- |
| `caddy` | HTTPS ให้โดเมน (ขอใบรับรอง Let's Encrypt เอง) แล้วส่งต่อให้ `web` | 80, 443 |
| `web` | เว็บ Next.js (image จาก `Dockerfile`) | ไม่เปิด |
| `mediamtx` | ดึงภาพจากกล้องผ่าน VPN, ทำ HLS, บันทึกภาพ, playback | ไม่เปิด |

```bash
TAPO_USER=... TAPO_PASSWORD=... npm run gen:cameras
RECORDINGS_DIR=/data/recordings CCTV_DOMAIN=cctv.jianchatea.com docker compose up -d --build
```

- ตอน `docker build` จะสร้างรายการกล้องจาก `data/*.csv` ใหม่ ถ้า CSV ผิด (IP ซ้ำ ฯลฯ) build จะหยุด
- `RECORDINGS_DIR` = ดิสก์/RAID ที่เก็บภาพ 60 วัน (ค่าเริ่มต้น `./recordings`)
- server ต้อง route ไปวง `10.0.x.x` ของสาขาได้ (ผ่าน FortiGate/VPN ที่สำนักงานใหญ่) เพราะ MediaMTX ต่อกล้องด้วย IP ภายใน

**ตั้งค่า DNS ที่ Cloudflare:**
1. เพิ่ม record `A` ชื่อ `cctv` → public IP ของ server กลาง
2. ตั้งเป็น **DNS only (เมฆสีเทา)** ไม่ใช่ Proxied (เมฆสีส้ม) เพราะ
   - แผนฟรีของ Cloudflare ไม่อนุญาตให้ส่งวิดีโอจำนวนมากผ่าน proxy (อาจโดนจำกัด/ระงับ)
   - Caddy ต้องรับ request จาก Let's Encrypt ที่ port 80 โดยตรงเพื่อออกใบรับรอง
3. เปิด port 80/443 ที่ firewall/router ของ server กลาง

## เครื่องบันทึกที่สำนักงานใหญ่: PC + กล่องดิสก์ (JBOD)

MediaMTX ไม่แปลงวิดีโอ (แค่รับภาพแล้วเขียนไฟล์) จึงใช้ PC ธรรมดาได้ ส่วนที่ต้องลงทุนคือดิสก์
660 กล้องเขียนลงดิสก์ประมาณ **62 MB/วินาที (~5.3 TB/วัน)** ตลอด 24 ชม.

```
 PC (Ubuntu 24.04 + Docker + MediaMTX)
   │  การ์ด HBA ──สาย SAS──► กล่องดิสก์ JBOD 24 ช่อง (HDD 22 TB × 24)
   │                          ZFS RAIDZ2 2 ชุด ≈ 350 TB ใช้งานได้
   └─ LAN ──► Router (VPN 66 สาขา + เน็ต 1 Gbps fixed IP)
 UPS จ่ายไฟให้ทั้ง PC และกล่องดิสก์
```

### รายการอุปกรณ์

| ส่วน | แนะนำ | หมายเหตุ |
| --- | --- | --- |
| PC | Core i5-14500 / Ryzen 7 7700, RAM 32–64 GB, NVMe 1 TB (ลง OS), PSU 650W Gold, LAN 2.5 GbE | เมนบอร์ดต้องมี **ช่อง PCIe x8 ว่าง** ให้การ์ด HBA |
| การ์ด HBA | Broadcom/LSI **9300-8e** (IT mode) | การ์ดร้อน ควรติดพัดลมเป่าเพิ่ม |
| สาย | SFF-8644 ↔ พอร์ตของกล่องดิสก์ | |
| กล่อง JBOD 24 ช่อง | Supermicro CSE-846 แบบ JBOD (backplane SAS3 expander) หรือ QNAP TL-R2400PES-RP | ต้องมี **power supply คู่** และเช็กว่ารองรับ Linux |
| HDD | 22 TB **CMR** × 24 (WD Purple Pro / Seagate SkyHawk AI / Exos / Ultrastar) | **ห้ามใช้ SMR** และห้ามใช้ดิสก์ desktop |
| UPS | Online 3 kVA | ต่อทั้ง PC และกล่องดิสก์ |
| เน็ต + router | Fiber ธุรกิจ 1 Gbps + fixed IP, router รับ VPN 66 tunnel ที่ ~500 Mbps | |

> ⚠️ กล่องเสริมของ Synology (DX/RX) ใช้ได้กับ NAS ของ Synology เท่านั้น ต่อกับ PC ไม่ได้

### ทยอยซื้อดิสก์ 2 รอบ

| รอบ | ดิสก์ | พื้นที่ใช้ได้ (ใช้ไม่เกิน 80%) | รองรับ |
| --- | --- | --- | --- |
| แรก | 12 ลูก (RAIDZ2) | ~175 TB | 66 สาขาได้ ~33 วัน หรือ ~35 สาขาครบ 60 วัน |
| สอง | +12 ลูก | ~350 TB | 66 สาขาครบ 60 วัน |

- กล้อง 1 ตัว (720p ~0.75 Mbps) ใช้ ~8 GB/วัน → สาขาละ 10 ตัว ≈ **4.9 TB ต่อ 60 วัน**
- ถ้าเปิดครบ 66 สาขาก่อนซื้อรอบสอง ให้ลด `recordDeleteAfter` ใน `gateway/mediamtx.template.yml` เป็น `30d` ชั่วคราว แล้วรัน `npm run gen:cameras` ใหม่
- **วัด bitrate จริงจากกล้อง 1 ตัวก่อนสั่งซื้อ** เพราะขนาดดิสก์ที่ต้องใช้อาจอยู่ระหว่าง 215–430 TB

### ตั้งค่าดิสก์ (ZFS)

```bash
sudo apt install -y zfsutils-linux smartmontools
```

ดูชื่อดิสก์ ใช้ชื่อแบบ `/dev/disk/by-id/...` เสมอ (ชื่อ `/dev/sdX` เปลี่ยนได้หลังรีบูต)

```bash
ls -l /dev/disk/by-id/ | grep -v part
```

สร้าง pool `cctv` จากดิสก์ชุดแรก 12 ลูก (แทน `DISK01`…`DISK12` ด้วยชื่อจริง)

```bash
sudo zpool create -o ashift=12 \
  -O recordsize=1M -O compression=lz4 -O atime=off -O xattr=sa \
  -m /data cctv raidz2 \
  /dev/disk/by-id/DISK01 /dev/disk/by-id/DISK02 /dev/disk/by-id/DISK03 \
  /dev/disk/by-id/DISK04 /dev/disk/by-id/DISK05 /dev/disk/by-id/DISK06 \
  /dev/disk/by-id/DISK07 /dev/disk/by-id/DISK08 /dev/disk/by-id/DISK09 \
  /dev/disk/by-id/DISK10 /dev/disk/by-id/DISK11 /dev/disk/by-id/DISK12
```

```bash
sudo zfs create cctv/recordings
```

ดิสก์รอบสองมาแล้ว เพิ่มเข้า pool เดิมได้เลยโดยไม่ต้องหยุดระบบ

```bash
sudo zpool add cctv raidz2 \
  /dev/disk/by-id/DISK13 /dev/disk/by-id/DISK14 /dev/disk/by-id/DISK15 \
  /dev/disk/by-id/DISK16 /dev/disk/by-id/DISK17 /dev/disk/by-id/DISK18 \
  /dev/disk/by-id/DISK19 /dev/disk/by-id/DISK20 /dev/disk/by-id/DISK21 \
  /dev/disk/by-id/DISK22 /dev/disk/by-id/DISK23 /dev/disk/by-id/DISK24
```

รันระบบโดยให้เก็บภาพลง pool นี้

```bash
RECORDINGS_DIR=/data/recordings docker compose up -d --build
```

### ดูแลประจำ

- **ดูสถานะดิสก์:** `zpool status -x` (ปกติจะตอบ `all pools are healthy`) และ `zpool list` (ดูว่าใช้พื้นที่ไปกี่ %)
- **ตรวจข้อมูลทั้ง pool (scrub):** Ubuntu ตั้งให้ทำเองเดือนละครั้งอยู่แล้ว (`/etc/cron.d/zfsutils-linux`) สั่งเองได้ด้วย `sudo zpool scrub cctv`
- **แจ้งเตือนทางอีเมล:** ตั้ง `ZED_EMAIL_ADDR` ใน `/etc/zfs/zed.d/zed.rc` (ZFS แจ้งเมื่อดิสก์เสีย) และเพิ่มบรรทัดนี้ใน `/etc/smartd.conf` (เตือนก่อนดิสก์เสีย) — ทั้งสองต้องตั้งเครื่องให้ส่งเมลได้ก่อน เช่น `msmtp`
  ```
  DEVICESCAN -a -o on -S on -n standby,q -s (S/../.././02|L/../../6/03) -W 4,45,50 -m <อีเมลทีม IT>
  ```
- **ดิสก์เสีย:** RAIDZ2 รับดิสก์เสียพร้อมกันได้ชุดละ 2 ลูก ให้เปลี่ยนทันที (`sudo zpool replace cctv <ดิสก์เก่า> <ดิสก์ใหม่>`)
- **พื้นที่ใกล้เต็ม:** ถ้า `zpool list` เกิน 85% ให้ลดวันเก็บหรือเพิ่มดิสก์ ถ้าเต็ม 100% ภาพใหม่จะบันทึกไม่ได้

## API (ต้อง login ก่อน)

| Endpoint | ทำอะไร |
| --- | --- |
| `GET /api/health` | ตรวจว่า server เข้าถึง gateway ผ่าน VPN ได้หรือไม่ |
| `GET /api/status` | สถานะ VPN/กล้องรายสาขา |
| `GET /api/alerts` | สาขา/กล้อง/เครื่องบันทึกที่หลุดอยู่ตอนนี้ (ใช้กับการ์ดแจ้งเตือนบนหน้าเว็บ) |
| `GET /api/cameras` | รายการกล้อง (ไม่มี IP ภายใน) |
| `GET /api/cameras/[id]/snapshot` | ภาพนิ่งล่าสุด |
| `GET /api/stream/[id]/main/index.m3u8` | สตรีม HLS ภาพหลัก (ใช้ `/sub/` สำหรับภาพย่อย) |
| `GET /api/playback/[id]/list?date=YYYY-MM-DD` | ช่วงเวลาที่มีไฟล์บันทึกของวันนั้น (เวลาไทย) |
| `GET /api/playback/[id]/video?start=<RFC3339>&duration=<วินาที>` | วิดีโอที่บันทึกไว้ (MP4) |

## โครงสร้างโปรเจกต์

```
src/
  proxy.ts                 ตรวจ session ก่อนเข้าทุกหน้า (Next 16 ใช้ proxy.ts แทน middleware)
  config/cameras.ts        type ของกล้อง (ข้อมูลมาจาก cameras.generated.ts ซึ่งสร้างจาก CSV)
  lib/                     config, session, gateway health, ข้อมูลกล้อง/เหตุการณ์
  instrumentation.ts       เริ่มตัวเฝ้าสถานะตอน server เปิด
  lib/monitor.ts           ตัวเฝ้าสถานะ VPN/กล้องรายสาขา + ประวัติเหตุการณ์
  lib/notify.ts            แจ้งเตือนสาขาหลุด: บนหน้าเว็บ, Telegram, LINE (ค่าเก็บใน notify.json)
  lib/users.ts             บัญชีผู้ใช้ (ไฟล์ users.json ใน CCTV_DATA_DIR, hash รหัสผ่านด้วย scrypt)
  components/              sidebar, สถานะ VPN, ตัวเล่น HLS, live grid, การ์ดแจ้งเตือน, ฟอร์มจัดการผู้ใช้/การแจ้งเตือน
  app/(app)/...            หน้าที่ต้อง login
  app/setup/               หน้าตั้งค่าครั้งแรก (สร้างบัญชีผู้ดูแล)
  app/login/               หน้า login
  app/actions/             server actions: login/logout/setup, จัดการผู้ใช้, ตั้งค่าการแจ้งเตือน
  app/api/...              API และตัว proxy สตรีม
gateway/
  mediamtx.template.yml    ส่วนหัวของ config MediaMTX (script เติมรายการกล้องต่อท้าย)
data/
  sites.csv                แผน IP ของแต่ละสาขา
  cameras.csv              รายการกล้องทุกตัว ← แก้ตรงนี้
scripts/
  generate-cameras.mjs     ตรวจ CSV แล้วสร้าง config ของเว็บและ MediaMTX
Dockerfile                 image ของเว็บ (Next.js standalone)
docker-compose.yml         web + mediamtx + caddy สำหรับ server กลาง
deploy/Caddyfile           HTTPS + reverse proxy ของโดเมน (แบบเครื่องเดียว)
deploy/droplet/            เว็บบน droplet: compose, config nginx, WireGuard
deploy/hq/                 เครื่องบันทึกสำนักงานใหญ่: compose MediaMTX + เว็บภายใน, WireGuard
```

## สิ่งที่ยังต้องทำต่อ

- [x] สถานะสาขา/กล้องและเหตุการณ์หลุด-กลับมาจากข้อมูลจริง (`src/lib/monitor.ts`)
- [x] แจ้งเตือนเมื่อสาขาหลุด: บนหน้าเว็บ + Telegram / LINE (`src/lib/notify.ts`)
- [ ] สิทธิ์ดูรายสาขา (ตอนนี้ผู้ดูทุกคนเห็นทุกสาขา)
- [ ] เหตุการณ์จากการตรวจจับในภาพ (การเคลื่อนไหว / AI) ยังไม่มี
- [ ] ดาวน์โหลดคลิปจากหน้าดูย้อนหลัง
- [x] ผู้ใช้หลายคนและสิทธิ์ 3 แบบ (ผู้ดูแล / ผู้ดู / จอมอนิเตอร์) จัดการจากหน้า ตั้งค่า
