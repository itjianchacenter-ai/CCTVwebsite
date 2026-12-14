import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { isRole, type PublicUser, type Role } from "./users-shared";

/**
 * บัญชีผู้ใช้ของเว็บ เก็บในไฟล์ {CCTV_DATA_DIR}/users.json (รหัสผ่านเก็บเป็น hash ด้วย scrypt)
 * จัดการได้จากหน้า "ตั้งค่า" ของเว็บ ไม่ต้องแก้ไฟล์ .env
 *
 * ไฟล์นี้ถูกใช้จาก proxy.ts ด้วย (Node runtime) จึงใช้ได้แค่ node:* และห้าม import ของฝั่ง React
 */

const scryptAsync = promisify(scrypt) as (password: string, salt: string, keylen: number) => Promise<Buffer>;

export type { PublicUser, Role } from "./users-shared";

type StoredUser = {
  username: string;
  role: Role;
  salt: string;
  hash: string;
  /** เพิ่มทุกครั้งที่เปลี่ยนรหัสผ่าน → session เก่าของผู้ใช้นั้นใช้ไม่ได้ทันที */
  sessionVersion: number;
  createdAt: string;
};

export type Account = { username: string; role: Role; v: number; source: "store" | "env" };

/** ข้อผิดพลาดที่แสดงให้ผู้ใช้เห็นได้ */
export class UserError extends Error {}

let dataDirReady: string | undefined;
/** โฟลเดอร์ข้อมูลของเว็บ (CCTV_DATA_DIR): บัญชีผู้ใช้, คีย์ session, ประวัติสถานะ */
export function dataDir(): string {
  if (!dataDirReady) {
    const dir = resolve(/* turbopackIgnore: true */ process.env.CCTV_DATA_DIR || ".data");
    mkdirSync(dir, { recursive: true });
    dataDirReady = dir;
  }
  return dataDirReady;
}

/* ---------- session secret ---------- */

let secretCache: string | undefined;

/** คีย์เซ็น session: ใช้ SESSION_SECRET ถ้าตั้งไว้ ไม่งั้นสร้างเองครั้งแรกแล้วเก็บไว้ในโฟลเดอร์ข้อมูล */
export function sessionSecret(): string {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  if (secretCache) return secretCache;
  const file = join(dataDir(), "session-secret");
  const read = () => readFileSync(file, "utf8").trim();
  try {
    secretCache = read();
  } catch {
    try {
      const fresh = randomBytes(32).toString("base64url");
      writeFileSync(file, `${fresh}\n`, { flag: "wx", mode: 0o600 });
      secretCache = fresh;
    } catch {
      secretCache = read(); // อีก process สร้างไปก่อนแล้ว
    }
  }
  if (!secretCache) throw new Error(`session secret ใน ${file} ว่างเปล่า`);
  return secretCache;
}

/* ---------- อ่าน/เขียนไฟล์ผู้ใช้ ---------- */

let cache: { key: string; users: StoredUser[] } | undefined;

function usersFile(): string {
  return join(dataDir(), "users.json");
}

/**
 * อ่านรายชื่อผู้ใช้ (cache ตามเวลาแก้ไขไฟล์)
 * ไฟล์เสีย/อ่านไม่ได้จะ throw ไม่ถือว่า "ยังไม่มีผู้ใช้" เพราะจะทำให้หน้าตั้งค่าครั้งแรกเปิดให้ใครก็ได้
 */
function readUsers(): StoredUser[] {
  const file = usersFile();
  let key: string;
  try {
    const s = statSync(file);
    key = `${s.ino}:${s.mtimeMs}:${s.size}`;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw err;
  }
  if (cache?.key === key) return cache.users;
  const parsed = JSON.parse(readFileSync(file, "utf8")) as { users?: StoredUser[] };
  if (!Array.isArray(parsed.users)) throw new Error(`รูปแบบไฟล์ ${file} ไม่ถูกต้อง`);
  cache = { key, users: parsed.users };
  return cache.users;
}

function writeUsers(users: StoredUser[]): void {
  const file = usersFile();
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, `${JSON.stringify({ users }, null, 2)}\n`, { mode: 0o600 });
  renameSync(tmp, file);
  cache = undefined;
}

/* ---------- ตัวช่วย ---------- */

/** เทียบ string แบบ constant-time (ใช้ hash ให้ความยาวเท่ากันเสมอ) */
export function safeEqual(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}

export function validateUsername(username: string): string | null {
  return /^[a-z0-9][a-z0-9._-]{2,31}$/.test(normalizeUsername(username))
    ? null
    : "ชื่อผู้ใช้ต้องยาว 3–32 ตัว ใช้ได้เฉพาะ a–z, 0–9, จุด, ขีด (-) และขีดล่าง (_)";
}

export function validatePassword(password: string): string | null {
  if (password.length < 8) return "รหัสผ่านต้องยาวอย่างน้อย 8 ตัวอักษร";
  if (password.length > 200) return "รหัสผ่านยาวเกินไป";
  return null;
}

async function hashPassword(password: string, salt: string): Promise<string> {
  return (await scryptAsync(password, salt, 64)).toString("base64url");
}

/**
 * บัญชีผู้ดูแลจาก env (ADMIN_USERNAME / ADMIN_PASSWORD): ไม่จำเป็นต้องตั้ง ใช้เมื่ออยากกำหนดบัญชีแรกจากไฟล์
 * หรือใช้กู้ระบบเมื่อลืมรหัสผ่าน; ถ้ามีผู้ใช้ชื่อเดียวกันในไฟล์ผู้ใช้ จะใช้รหัสผ่านจากไฟล์ผู้ใช้แทน
 */
function getEnvAdmin(): { username: string; password: string } | null {
  const username = process.env.ADMIN_USERNAME;
  const password = process.env.ADMIN_PASSWORD;
  if (!username || !password) return null;
  return { username: normalizeUsername(username), password };
}

function toAccount(u: StoredUser): Account {
  return { username: u.username, role: u.role, v: u.sessionVersion, source: "store" };
}

/** จำนวนผู้ดูแลที่ login ได้จริง (รวมบัญชีจาก env ที่ยังไม่ถูกแทนที่) */
function adminCount(users: StoredUser[]): number {
  const env = getEnvAdmin();
  const envCounts = env && !users.some((u) => u.username === env.username) ? 1 : 0;
  return users.filter((u) => u.role === "admin").length + envCounts;
}

/* ---------- ใช้งาน ---------- */

/** ยังไม่มีบัญชีใดเลย → ให้เปิดหน้า /setup เพื่อสร้างผู้ดูแลคนแรก */
export function needsSetup(): boolean {
  return readUsers().length === 0 && !getEnvAdmin();
}

/** หาบัญชีจากชื่อ (ใช้ตรวจ session ทุก request) */
export function resolveAccount(username: string): Account | null {
  const name = normalizeUsername(username);
  const stored = readUsers().find((u) => u.username === name);
  if (stored) return toAccount(stored);
  const env = getEnvAdmin();
  if (env && env.username === name) return { username: name, role: "admin", v: 0, source: "env" };
  return null;
}

/** ตรวจชื่อผู้ใช้ + รหัสผ่าน */
export async function authenticate(username: string, password: string): Promise<Account | null> {
  const name = normalizeUsername(username);
  const stored = readUsers().find((u) => u.username === name);
  if (stored) {
    return safeEqual(await hashPassword(password, stored.salt), stored.hash) ? toAccount(stored) : null;
  }
  // ใช้เวลาเท่ากันไม่ว่าจะมีชื่อนี้หรือไม่ กันการเดาชื่อผู้ใช้จากเวลาตอบ
  await hashPassword(password, "no-such-user");
  const env = getEnvAdmin();
  if (env && safeEqual(name, env.username) && safeEqual(password, env.password)) {
    return { username: env.username, role: "admin", v: 0, source: "env" };
  }
  return null;
}

export function listPublicUsers(): PublicUser[] {
  const users = readUsers();
  const list: PublicUser[] = users.map((u) => ({ username: u.username, role: u.role, createdAt: u.createdAt, source: "store" }));
  const env = getEnvAdmin();
  if (env && !users.some((u) => u.username === env.username)) {
    list.unshift({ username: env.username, role: "admin", createdAt: null, source: "env" });
  }
  return list;
}

/**
 * หมายเหตุ: ทุกฟังก์ชันที่แก้ไฟล์ จะคำนวณ hash ให้เสร็จก่อน แล้วค่อย "อ่าน → ตรวจ → เขียน" รวดเดียวแบบ sync
 * เพื่อไม่ให้คำขอที่เข้ามาพร้อมกันเขียนทับกัน
 */
export async function createUser(
  username: string,
  password: string,
  role: Role,
  options: { onlyIfNoAccounts?: boolean } = {},
): Promise<Account> {
  const name = normalizeUsername(username);
  const invalid = validateUsername(name) ?? validatePassword(password);
  if (invalid) throw new UserError(invalid);
  if (!isRole(role)) throw new UserError("สิทธิ์ไม่ถูกต้อง");

  const salt = randomBytes(16).toString("base64url");
  const hash = await hashPassword(password, salt);

  if (options.onlyIfNoAccounts && !needsSetup()) throw new UserError("ระบบถูกตั้งค่าไปแล้ว กรุณาเข้าสู่ระบบ");
  if (resolveAccount(name)) throw new UserError(`มีผู้ใช้ชื่อ ${name} อยู่แล้ว`);
  const user: StoredUser = { username: name, role, salt, hash, sessionVersion: 1, createdAt: new Date().toISOString() };
  writeUsers([...readUsers(), user]);
  return toAccount(user);
}

/** ตั้งรหัสผ่านใหม่ (ถ้าเป็นบัญชีจาก env จะย้ายมาเก็บในไฟล์ผู้ใช้ และรหัสใน env จะเลิกใช้) */
export async function setPassword(username: string, password: string): Promise<Account> {
  const name = normalizeUsername(username);
  const invalid = validatePassword(password);
  if (invalid) throw new UserError(invalid);

  const salt = randomBytes(16).toString("base64url");
  const hash = await hashPassword(password, salt);

  const users = readUsers();
  const existing = users.find((u) => u.username === name);
  if (existing) {
    const updated: StoredUser = { ...existing, salt, hash, sessionVersion: existing.sessionVersion + 1 };
    writeUsers(users.map((u) => (u.username === name ? updated : u)));
    return toAccount(updated);
  }
  if (getEnvAdmin()?.username === name) {
    const created: StoredUser = { username: name, role: "admin", salt, hash, sessionVersion: 1, createdAt: new Date().toISOString() };
    writeUsers([...users, created]);
    return toAccount(created);
  }
  throw new UserError(`ไม่พบผู้ใช้ ${name}`);
}

export function deleteUser(username: string, actor: string): void {
  const name = normalizeUsername(username);
  if (name === normalizeUsername(actor)) throw new UserError("ลบบัญชีของตัวเองไม่ได้");
  const users = readUsers();
  const target = users.find((u) => u.username === name);
  if (!target) throw new UserError(`ไม่พบผู้ใช้ ${name} (บัญชีจากไฟล์ .env ลบจากหน้านี้ไม่ได้)`);
  if (target.role === "admin" && adminCount(users) <= 1) throw new UserError("ต้องเหลือผู้ดูแลอย่างน้อย 1 คน");
  writeUsers(users.filter((u) => u.username !== name));
}
