#!/usr/bin/env node
/**
 * สร้างรายการกล้องจาก CSV
 *
 *   data/sites.csv    แผน IP ของแต่ละสาขา
 *   data/cameras.csv  กล้องทุกตัว
 *
 * ผลลัพธ์:
 *   src/config/cameras.generated.ts   รายการกล้องที่เว็บใช้
 *   gateway/mediamtx.yml              config MediaMTX (ไม่ขึ้น git เพราะมีรหัสกล้อง)
 *
 * ใช้งาน:
 *   npm run gen:cameras                      ตรวจ + สร้างไฟล์ (รหัสกล้องเป็น placeholder)
 *   TAPO_USER=xxx TAPO_PASSWORD=yyy npm run gen:cameras   ใส่ Camera Account ของ Tapo ลง mediamtx.yml
 *   npm run gen:cameras -- --check           ตรวจอย่างเดียว ไม่เขียนไฟล์
 *   npm run gen:cameras -- --data <โฟลเดอร์>  ใช้ CSV จากโฟลเดอร์อื่น
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const args = process.argv.slice(2);
const checkOnly = args.includes("--check");
const dataDir = resolve(ROOT, args.includes("--data") ? args[args.indexOf("--data") + 1] : "data");

/** bitrate โดยประมาณ (ใช้คำนวณ upload/ดิสก์เท่านั้น: วัดค่าจริงแล้วแก้ตรงนี้) */
const EST_MBPS = { main: 2, sub: 0.75 }; // main = stream1 2K, sub = stream2 720p
const RETENTION_DAYS = 60;
const RESOLUTIONS = { "Tapo C520WS": "2560×1440" };

// ---------------------------------------------------------------- CSV

/** อ่าน CSV (รองรับ BOM, "ค่าที่มี , หรือ "" ข้างใน", CRLF) → [{ row, ...fields }] */
function readCsv(file) {
  const text = readFileSync(file, "utf8").replace(/^﻿/, "");
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }
  const [header, ...body] = rows;
  const keys = header.map((h) => h.trim());
  return body
    .map((cells, i) => ({ cells, line: i + 2 }))
    .filter(({ cells }) => cells.some((c) => c.trim() !== ""))
    .map(({ cells, line }) => Object.fromEntries([["line", line], ...keys.map((k, j) => [k, (cells[j] ?? "").trim()])]));
}

// ---------------------------------------------------------------- IP helpers

function ipToInt(ip) {
  const parts = ip.split(".");
  if (parts.length !== 4 || parts.some((p) => !/^\d{1,3}$/.test(p) || Number(p) > 255)) return null;
  return parts.reduce((n, p) => n * 256 + Number(p), 0);
}

function parseCidr(cidr) {
  const [ip, bits] = cidr.split("/");
  const base = ipToInt(ip ?? "");
  const prefix = Number(bits);
  if (base === null || !Number.isInteger(prefix) || prefix < 8 || prefix > 30) return null;
  const size = 2 ** (32 - prefix);
  const network = base - (base % size);
  if (network !== base) return null; // ต้องเป็นเลข network เช่น 10.0.1.0/24
  return { network, broadcast: network + size - 1 };
}

/** "a-b" → { from, to } */
function parseRange(range) {
  if (!range) return null;
  const [a, b] = range.split("-").map((s) => ipToInt(s.trim()));
  if (a === null || b === null || a === undefined || b === undefined || a > b) return undefined;
  return { from: a, to: b };
}

const inRange = (n, r) => r && n >= r.from && n <= r.to;

// ---------------------------------------------------------------- validate

const errors = [];
const warnings = [];
const err = (file, line, msg) => errors.push(`${file}:${line}  ${msg}`);
const warn = (file, line, msg) => warnings.push(`${file}:${line}  ${msg}`);

const sitesFile = join(dataDir, "sites.csv");
const camerasFile = join(dataDir, "cameras.csv");
const siteRows = readCsv(sitesFile);
const cameraRows = readCsv(camerasFile);

const sites = new Map();
for (const s of siteRows) {
  const f = "sites.csv";
  if (!s.site_code) {
    err(f, s.line, "ไม่มี site_code");
    continue;
  }
  if (sites.has(s.site_code)) err(f, s.line, `site_code "${s.site_code}" ซ้ำกับบรรทัด ${sites.get(s.site_code).line}`);
  const net = parseCidr(s.subnet);
  if (!net) err(f, s.line, `subnet "${s.subnet}" ไม่ถูกต้อง (ตัวอย่าง 10.0.1.0/24)`);
  const router = ipToInt(s.router_ip);
  if (net && (router === null || router <= net.network || router >= net.broadcast))
    err(f, s.line, `router_ip "${s.router_ip}" ไม่อยู่ในวง ${s.subnet}`);
  const camRange = parseRange(s.camera_ip_range);
  const dhcp = parseRange(s.dhcp_range);
  if (camRange === undefined) err(f, s.line, `camera_ip_range "${s.camera_ip_range}" ไม่ถูกต้อง (ตัวอย่าง 10.0.1.1-10.0.1.30)`);
  if (dhcp === undefined) err(f, s.line, `dhcp_range "${s.dhcp_range}" ไม่ถูกต้อง`);
  if (net && camRange && (camRange.from <= net.network || camRange.to >= net.broadcast)) err(f, s.line, "camera_ip_range อยู่นอกวง subnet");
  if (net && dhcp && (dhcp.from <= net.network || dhcp.to >= net.broadcast)) err(f, s.line, "dhcp_range อยู่นอกวง subnet");
  if (camRange && dhcp && camRange.from <= dhcp.to && dhcp.from <= camRange.to) err(f, s.line, "camera_ip_range ทับกับ dhcp_range");
  sites.set(s.site_code, { ...s, net, router, camRange, dhcp });
}

// วง subnet ของแต่ละสาขาต้องไม่ทับกัน
const nets = [...sites.values()].filter((s) => s.net).sort((a, b) => a.net.network - b.net.network);
for (let i = 1; i < nets.length; i++) {
  if (nets[i].net.network <= nets[i - 1].net.broadcast)
    err("sites.csv", nets[i].line, `subnet ${nets[i].subnet} (${nets[i].site_code}) ทับกับ ${nets[i - 1].subnet} (${nets[i - 1].site_code})`);
}

const cameras = [];
const seenId = new Map();
const seenIp = new Map();
const seenMac = new Map();
for (const c of cameraRows) {
  const f = "cameras.csv";
  const enabled = (c.enabled || "yes").toLowerCase();
  // record: sub = บันทึก stream2 720p (ค่าเริ่มต้น), main = บันทึก stream1 2K, no = ไม่บันทึก (yes = sub)
  let record = (c.record || "sub").toLowerCase();
  if (record === "yes") record = "sub";
  if (!["yes", "no"].includes(enabled)) err(f, c.line, `enabled ต้องเป็น yes หรือ no (ได้ "${c.enabled}")`);
  if (!["sub", "main", "no"].includes(record)) err(f, c.line, `record ต้องเป็น sub, main หรือ no (ได้ "${c.record}")`);

  if (!/^[a-z0-9][a-z0-9-]{0,62}$/.test(c.camera_id) || c.camera_id.endsWith("-sub"))
    err(f, c.line, `camera_id "${c.camera_id}" ใช้ได้เฉพาะ a-z 0-9 และ - (ห้ามลงท้าย -sub)`);
  if (seenId.has(c.camera_id)) err(f, c.line, `camera_id "${c.camera_id}" ซ้ำกับบรรทัด ${seenId.get(c.camera_id)}`);
  seenId.set(c.camera_id, c.line);

  const site = sites.get(c.site_code);
  if (!site) err(f, c.line, `site_code "${c.site_code}" ไม่มีใน sites.csv`);
  if (!c.camera_name) err(f, c.line, "ไม่มี camera_name");

  const ip = ipToInt(c.ip);
  if (ip === null) err(f, c.line, `ip "${c.ip}" ไม่ถูกต้อง`);
  else {
    if (seenIp.has(c.ip)) err(f, c.line, `ip ${c.ip} ซ้ำกับบรรทัด ${seenIp.get(c.ip)}`);
    seenIp.set(c.ip, c.line);
    if (site?.net) {
      if (ip <= site.net.network || ip >= site.net.broadcast) err(f, c.line, `ip ${c.ip} ไม่อยู่ในวงของ ${c.site_code} (${site.subnet})`);
      else if (ip === site.router) err(f, c.line, `ip ${c.ip} ชนกับ router ของ ${c.site_code}`);
      else if (inRange(ip, site.dhcp)) err(f, c.line, `ip ${c.ip} อยู่ในช่วง DHCP ของ ${c.site_code} (${site.dhcp_range}) อาจชนกับอุปกรณ์อื่น`);
      else if (site.camRange && !inRange(ip, site.camRange)) warn(f, c.line, `ip ${c.ip} อยู่นอกช่วงกล้องที่วางแผนไว้ (${site.camera_ip_range})`);
    }
  }

  if (c.mac) {
    const mac = c.mac.toUpperCase().replace(/-/g, ":");
    if (!/^([0-9A-F]{2}:){5}[0-9A-F]{2}$/.test(mac)) err(f, c.line, `mac "${c.mac}" ไม่ถูกต้อง (ตัวอย่าง AA:BB:CC:DD:EE:FF)`);
    else if (seenMac.has(mac)) err(f, c.line, `mac ${mac} ซ้ำกับบรรทัด ${seenMac.get(mac)}`);
    else seenMac.set(mac, c.line);
    c.mac = mac;
  }

  if (enabled === "yes") cameras.push({ ...c, siteName: site?.site_name ?? c.site_code, record: record === "no" ? null : record });
}

for (const w of warnings) console.warn(`⚠ ${w}`);
if (errors.length) {
  for (const e of errors) console.error(`✗ ${e}`);
  console.error(`\nพบข้อผิดพลาด ${errors.length} รายการ: แก้ CSV แล้วรันใหม่ (ยังไม่ได้เขียนไฟล์ใด ๆ)`);
  process.exit(1);
}

// ---------------------------------------------------------------- summary

const recorded = cameras.filter((c) => c.record);
const count = (q) => recorded.filter((c) => c.record === q).length;
const perSite = new Map();
for (const c of cameras) if (c.record) perSite.set(c.site_code, (perSite.get(c.site_code) ?? 0) + EST_MBPS[c.record]);
const maxSiteMbps = Math.max(0, ...perSite.values());
const totalMbps = recorded.reduce((sum, c) => sum + EST_MBPS[c.record], 0);
const storageTb = (totalMbps * 10.8 * RETENTION_DAYS) / 1000;

console.log(`✓ ${sites.size} วง IP, กล้องที่เปิดใช้ ${cameras.length} ตัว ใน ${new Set(cameras.map((c) => c.site_code)).size} สาขา`);
console.log(`  บันทึกที่ server กลาง: 720p (sub) ${count("sub")} ตัว, 2K (main) ${count("main")} ตัว, ไม่บันทึก ${cameras.length - recorded.length} ตัว`);
console.log(`  ประมาณการ (sub ${EST_MBPS.sub} Mbps, main ${EST_MBPS.main} Mbps ต่อกล้อง):`);
console.log(`  - upload ต่อเนื่องของสาขาที่มากสุด: ~${maxSiteMbps.toFixed(1)} Mbps (+${EST_MBPS.main} Mbps ต่อกล้องที่มีคนเปิดดู 2K)`);
console.log(`  - download รวมที่ server กลาง: ~${totalMbps.toFixed(0)} Mbps`);
console.log(`  - ดิสก์สำหรับเก็บ ${RETENTION_DAYS} วัน: ~${storageTb.toFixed(0)} TB`);

if (checkOnly) process.exit(0);

// ---------------------------------------------------------------- write web config

const esc = (s) => JSON.stringify(s);
const tsLines = cameras.map(
  (c) =>
    `  { id: ${esc(c.camera_id)}, name: ${esc(c.camera_name)}, siteCode: ${esc(c.site_code)}, site: ${esc(c.siteName)}, ` +
    `location: ${esc(c.location)}, ip: ${esc(c.ip)}, ${c.mac ? `mac: ${esc(c.mac)}, ` : ""}model: ${esc(c.model || "-")}, ` +
    `resolution: ${esc(RESOLUTIONS[c.model] ?? "-")}, streamPath: ${esc(c.camera_id)}, subStreamPath: ${esc(`${c.camera_id}-sub`)}, ` +
    `status: "online", recording: ${Boolean(c.record)}${c.record ? `, recordQuality: ${esc(c.record)}` : ""} },`,
);
// สาขาที่มีกล้องเปิดใช้ (ใช้ในหน้า "สถานะสาขา")
const usedSites = new Set(cameras.map((c) => c.site_code));
const siteLines = [...sites.values()]
  .filter((s) => usedSites.has(s.site_code))
  .map((s) => `  { code: ${esc(s.site_code)}, name: ${esc(s.site_name || s.site_code)}, subnet: ${esc(s.subnet)}, routerIp: ${esc(s.router_ip)} },`);
writeFileSync(
  join(ROOT, "src/config/cameras.generated.ts"),
  `// ไฟล์นี้สร้างอัตโนมัติจาก data/*.csv ด้วย \`npm run gen:cameras\`: ห้ามแก้ด้วยมือ\nimport type { Camera, Site } from "./cameras";\n\n` +
    `export const generatedSites: Site[] = [\n${siteLines.join("\n")}\n];\n\n` +
    `export const generatedCameras: Camera[] = [\n${tsLines.join("\n")}\n];\n`,
);

// ---------------------------------------------------------------- write MediaMTX config

const user = process.env.TAPO_USER;
const pass = process.env.TAPO_PASSWORD;
const cred = user && pass ? `${encodeURIComponent(user)}:${encodeURIComponent(pass)}` : "TAPO_USER:TAPO_PASSWORD";
const template = readFileSync(join(ROOT, "gateway/mediamtx.template.yml"), "utf8");
const paths = cameras.map((c) => {
  // path ที่บันทึกจะดึงภาพตลอดเวลา (sourceOnDemand: false) ส่วนอีก path ดึงเฉพาะตอนมีคนดู
  const recordLines = ["    sourceOnDemand: false", "    record: true"];
  return [
    `  # ${c.siteName} / ${c.camera_name}${c.location ? ` (${c.location})` : ""}`.replace(/\s+/g, " ").replace(/^ /, "  "),
    `  ${c.camera_id}:`,
    `    source: rtsp://${cred}@${c.ip}:554/stream1`,
    ...(c.record === "main" ? recordLines : []),
    `  ${c.camera_id}-sub:`,
    `    source: rtsp://${cred}@${c.ip}:554/stream2`,
    ...(c.record === "sub" ? recordLines : []),
  ].join("\n");
});
writeFileSync(
  join(ROOT, "gateway/mediamtx.yml"),
  `${template}\n# ---- สร้างอัตโนมัติจาก data/cameras.csv ----\npaths:\n${paths.join("\n\n")}\n`,
  { mode: 0o600 },
);

console.log("✓ เขียน src/config/cameras.generated.ts");
console.log(`✓ เขียน gateway/mediamtx.yml (${cameras.length * 2} paths)`);
if (!(user && pass)) console.warn("⚠ ยังไม่ได้ใส่ TAPO_USER / TAPO_PASSWORD: mediamtx.yml ใช้ placeholder อยู่");
