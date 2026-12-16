"use client";

import { useState, useTransition } from "react";
import { saveAndTestNotify, saveNotifySettings, searchTelegramChats, type ChatSearchState } from "@/app/actions/notify";
import { formatThaiDateTime } from "@/lib/events";
import type { FormState } from "@/lib/form-action";
import { CHANNELS, CHANNEL_LABELS, MAX_DELAY_MINUTES, type NotifyView } from "@/lib/notify-shared";

const FIELD = "rounded-md border border-white/10 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-emerald-500";
const INPUT = `w-full ${FIELD}`;
const PRIMARY = "rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium hover:bg-emerald-500 disabled:opacity-50";
const SECONDARY = "rounded-md border border-white/10 px-4 py-2 text-sm hover:bg-white/5 disabled:opacity-50";
const GHOST = "rounded-md border border-white/10 px-3 py-1.5 text-xs hover:bg-white/5 disabled:opacity-50";
const PANEL = "rounded-lg border border-white/10 p-4";

function Check({ name, checked, onChange, children }: { name: string; checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="flex items-start gap-2 text-sm text-zinc-200">
      <input
        type="checkbox"
        name={name}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 size-4 shrink-0 accent-emerald-500"
      />
      <span>{children}</span>
    </label>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-sm text-zinc-300">
      {label}
      {children}
      {hint && <span className="text-xs text-zinc-500">{hint}</span>}
    </label>
  );
}

function HowTo({ title, steps }: { title: string; steps: React.ReactNode[] }) {
  return (
    <details className="mt-3 text-xs text-zinc-400">
      <summary className="cursor-pointer text-zinc-300 hover:text-white">{title}</summary>
      <ol className="mt-2 list-decimal space-y-1 pl-5 leading-relaxed">
        {steps.map((step, i) => (
          <li key={i}>{step}</li>
        ))}
      </ol>
    </details>
  );
}

/** ตั้งค่าการแจ้งเตือนสาขาหลุด (เฉพาะผู้ดูแล) */
export function NotifyForm({ initial }: { initial: NotifyView }) {
  const [web, setWeb] = useState(initial.web);
  const [delay, setDelay] = useState(String(initial.delayMinutes));
  const [recovery, setRecovery] = useState(initial.recovery);
  const [cameras, setCameras] = useState(initial.cameras);
  const [tgOn, setTgOn] = useState(initial.telegram.enabled);
  const [tgToken, setTgToken] = useState("");
  const [tgChat, setTgChat] = useState(initial.telegram.chatId);
  const [lineOn, setLineOn] = useState(initial.line.enabled);
  const [lineToken, setLineToken] = useState("");
  const [lineTo, setLineTo] = useState(initial.line.to);

  const [result, setResult] = useState<FormState>({});
  const [search, setSearch] = useState<ChatSearchState>({});
  const [intent, setIntent] = useState<"save" | "test" | "search">("save");
  const [busy, startTransition] = useTransition();
  const saving = busy && intent === "save";
  const testing = busy && intent === "test";
  const searching = busy && intent === "search";

  /**
   * เรียก action เองแทนการใส่ใน <form action>: แบบนั้น React จะ reset ฟอร์มหลังส่งทุกครั้ง
   * ทำให้ช่องติ๊กเด้งกลับค่าเดิมเมื่อบันทึกไม่ผ่าน; ปุ่มที่กดบอกงานด้วย name="intent"
   */
  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
    const next = data.get("intent") === "search" ? "search" : data.get("intent") === "test" ? "test" : "save";
    setIntent(next);
    startTransition(async () => {
      if (next === "search") {
        setSearch(await searchTelegramChats({}, data));
        return;
      }
      setResult({});
      const outcome = await (next === "test" ? saveAndTestNotify : saveNotifySettings)({}, data);
      setResult(outcome);
      // บันทึกสำเร็จแล้วล้างช่อง token (ค่าถูกเก็บฝั่ง server แล้ว ไม่ต้องค้างไว้ในหน้า)
      if (!outcome.error || outcome.error.startsWith("บันทึกแล้ว")) {
        setTgToken("");
        setLineToken("");
      }
    });
  }

  const savedHint = (has: boolean) => (has ? "ตั้งไว้แล้ว เว้นว่างถ้าไม่เปลี่ยน" : undefined);

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      {!initial.monitoring && (
        <p className="rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
          ตอนนี้เว็บอยู่ในโหมดจำลอง การ์ดแจ้งเตือนจึงแสดงสาขาตัวอย่าง และยังไม่มีการส่งข้อความจริง แต่ตั้งค่าและส่งข้อความทดสอบไว้ล่วงหน้าได้
        </p>
      )}

      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2 text-sm text-zinc-200">
          <label htmlFor="delayMinutes">แจ้งเมื่อหลุดนานเกิน</label>
          <input
            id="delayMinutes"
            name="delayMinutes"
            type="number"
            min={0}
            max={MAX_DELAY_MINUTES}
            required
            value={delay}
            onChange={(e) => setDelay(e.target.value)}
            className={`${FIELD} w-20`}
          />
          <span>นาที</span>
          <span className="basis-full text-xs text-zinc-500">
            สัญญาณ 4G ที่กระตุกแล้วกลับมาเองภายในเวลานี้จะไม่ถูกแจ้ง (0 = แจ้งทันที)
          </span>
        </div>
        <Check name="recovery" checked={recovery} onChange={setRecovery}>
          แจ้งอีกครั้งเมื่อกลับมาเชื่อมต่อ
        </Check>
        <Check name="cameras" checked={cameras} onChange={setCameras}>
          แจ้งกล้องเดี่ยวที่ไม่มีสัญญาณด้วย
          <span className="block text-xs text-zinc-500">ปกติแจ้งเฉพาะเมื่อหลุดทั้งสาขา และเมื่อเว็บติดต่อเครื่องบันทึกไม่ได้</span>
        </Check>
      </div>

      <fieldset className={PANEL}>
        <Check name="web" checked={web} onChange={setWeb}>
          <span className="font-medium">แจ้งบนหน้าเว็บ</span>
          <span className="block text-xs text-zinc-500">
            ขึ้นการ์ดแจ้งเตือนพร้อมเสียงบนทุกหน้า รวมถึงจอมอนิเตอร์ ไม่ต้องต่อบริการภายนอก แต่ต้องมีหน้าเว็บเปิดอยู่จึงจะเห็น
            แต่ละเครื่องเปิด/ปิดเสียงเองได้ที่ปุ่มกระดิ่งมุมบนขวา
          </span>
        </Check>
      </fieldset>

      <fieldset className={PANEL}>
        <Check name="telegramEnabled" checked={tgOn} onChange={setTgOn}>
          <span className="font-medium">ส่งทาง Telegram (ทางเลือกเสริม)</span>
          <span className="block text-xs text-zinc-500">รู้ได้แม้ไม่ได้เปิดเว็บ ฟรี ไม่จำกัดจำนวนข้อความ</span>
        </Check>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Field label="Bot token" hint={savedHint(initial.telegram.hasToken)}>
            <input
              name="telegramToken"
              type="password"
              autoComplete="off"
              value={tgToken}
              onChange={(e) => setTgToken(e.target.value)}
              placeholder={initial.telegram.hasToken ? "••••••••" : "123456789:AA…"}
              className={INPUT}
            />
          </Field>
          <Field label="Chat ID" hint="กลุ่มจะเป็นเลขติดลบ">
            <input name="telegramChatId" autoComplete="off" value={tgChat} onChange={(e) => setTgChat(e.target.value)} className={INPUT} />
          </Field>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="submit" name="intent" value="search" formNoValidate disabled={busy} className={GHOST}>
            {searching ? "กำลังค้นหา…" : "ค้นหา Chat ID"}
          </button>
          {search.error && <span role="alert" className="text-xs text-red-400">{search.error}</span>}
          {search.chats?.length === 0 && (
            <span className="text-xs text-zinc-400">ยังไม่พบแชท ให้ส่งข้อความหาบอท (หรือพิมพ์ในกลุ่มที่มีบอท) แล้วกดค้นหาอีกครั้ง</span>
          )}
          {search.chats?.map((chat) => (
            <button key={chat.id} type="button" onClick={() => setTgChat(chat.id)} className={`${GHOST} ${tgChat === chat.id ? "border-emerald-500 text-emerald-300" : ""}`}>
              {chat.label} ({chat.id})
            </button>
          ))}
        </div>
        <HowTo
          title="วิธีตั้ง Telegram"
          steps={[
            <>ในแอป Telegram ค้นหา <b>@BotFather</b> พิมพ์ <code className="font-mono">/newbot</code> ตั้งชื่อบอท แล้วคัดลอก token ที่ได้มาใส่ช่อง Bot token</>,
            <>สร้างกลุ่มสำหรับรับแจ้งเตือน เพิ่มบอทเข้ากลุ่ม แล้วพิมพ์ข้อความอะไรก็ได้ในกลุ่ม 1 ครั้ง (ถ้าจะรับคนเดียว ให้กด Start กับบอท)</>,
            <>กด “ค้นหา Chat ID” แล้วเลือกกลุ่มที่ขึ้นมา</>,
            <>ติ๊ก “ส่งทาง Telegram” แล้วกด “บันทึกและส่งข้อความทดสอบ”</>,
          ]}
        />
      </fieldset>

      <fieldset className={PANEL}>
        <Check name="lineEnabled" checked={lineOn} onChange={setLineOn}>
          <span className="font-medium">ส่งทาง LINE (ทางเลือกเสริม)</span>
          <span className="block text-xs text-zinc-500">
            ใช้ LINE Official Account: แพ็กเกจฟรีส่งได้ราว 300 ข้อความต่อเดือน นับตามจำนวนผู้รับ (ส่งเข้ากลุ่ม 5 คน = 5 ข้อความ)
          </span>
        </Check>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Field label="Channel access token" hint={savedHint(initial.line.hasToken)}>
            <input
              name="lineToken"
              type="password"
              autoComplete="off"
              value={lineToken}
              onChange={(e) => setLineToken(e.target.value)}
              placeholder={initial.line.hasToken ? "••••••••" : ""}
              className={INPUT}
            />
          </Field>
          <Field label="ส่งถึง (ไม่บังคับ)" hint="เว้นว่าง = ทุกคนที่เพิ่มบอทเป็นเพื่อน">
            <input name="lineTo" autoComplete="off" value={lineTo} onChange={(e) => setLineTo(e.target.value)} placeholder="U… / C…" className={INPUT} />
          </Field>
        </div>
        <HowTo
          title="วิธีตั้ง LINE"
          steps={[
            <>สร้าง LINE Official Account (ฟรี) ที่ manager.line.biz แล้วเปิดใช้ Messaging API ในเมนู ตั้งค่า</>,
            <>เข้า developers.line.biz เลือก channel ของบัญชีนั้น แท็บ Messaging API กด Issue ที่ Channel access token (long-lived) แล้วคัดลอกมาใส่</>,
            <>ให้คนที่ต้องรับแจ้งเตือนเพิ่มบัญชีนี้เป็นเพื่อน (สแกน QR ในหน้าเดียวกัน)</>,
            <>ติ๊ก “ส่งทาง LINE” แล้วกด “บันทึกและส่งข้อความทดสอบ” ผลทดสอบจะบอกจำนวนข้อความที่ใช้ไปในเดือนนี้ด้วย</>,
          ]}
        />
      </fieldset>

      {CHANNELS.some((c) => initial.last[c]) && (
        <ul className="space-y-1 text-xs text-zinc-400">
          {CHANNELS.map((c) => {
            const last = initial.last[c];
            if (!last) return null;
            return (
              <li key={c}>
                {CHANNEL_LABELS[c]} ส่งครั้งล่าสุด {formatThaiDateTime(last.at)}:{" "}
                {last.ok ? <span className="text-emerald-400">สำเร็จ</span> : <span className="text-red-400">ไม่สำเร็จ ({last.error})</span>}
              </li>
            );
          })}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" name="intent" value="save" disabled={busy} className={PRIMARY}>
          {saving ? "กำลังบันทึก…" : "บันทึก"}
        </button>
        <button type="submit" name="intent" value="test" disabled={busy} className={SECONDARY}>
          {testing ? "กำลังส่ง…" : "บันทึกและส่งข้อความทดสอบ"}
        </button>
      </div>
      <Result state={result} />
    </form>
  );
}

function Result({ state }: { state: FormState }) {
  if (state.error) return <p role="alert" className="text-sm text-red-400">{state.error}</p>;
  if (state.ok) return <p role="status" className="text-sm text-emerald-400">{state.ok}</p>;
  return null;
}
