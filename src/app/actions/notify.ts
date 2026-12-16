"use server";

import { field, requireAdmin, runAction, type FormState } from "@/lib/form-action";
import { findTelegramChats, saveNotifyConfig, sendTestNotification } from "@/lib/notify";
import { CHANNEL_LABELS, type TelegramChat } from "@/lib/notify-shared";
import { UserError } from "@/lib/users";

/** ตั้งค่าการแจ้งเตือนจากหน้า "ตั้งค่า" (เฉพาะผู้ดูแล; ทุก action ตรวจสิทธิ์เองทุกครั้ง) */

function saveFrom(formData: FormData): void {
  const on = (name: string) => formData.get(name) === "on";
  saveNotifyConfig({
    web: on("web"),
    delayMinutes: Number(field(formData, "delayMinutes")),
    recovery: on("recovery"),
    cameras: on("cameras"),
    telegram: { enabled: on("telegramEnabled"), token: field(formData, "telegramToken"), chatId: field(formData, "telegramChatId") },
    line: { enabled: on("lineEnabled"), token: field(formData, "lineToken"), to: field(formData, "lineTo") },
  });
}

export async function saveNotifySettings(_prev: FormState, formData: FormData): Promise<FormState> {
  return runAction(async () => {
    await requireAdmin();
    saveFrom(formData);
    return "บันทึกการแจ้งเตือนแล้ว";
  });
}

/** บันทึกค่าในฟอร์ม แล้วส่งข้อความทดสอบไปทุกช่องทางที่เปิดไว้ */
export async function saveAndTestNotify(_prev: FormState, formData: FormData): Promise<FormState> {
  let failed: string | undefined;
  const state = await runAction(async () => {
    const admin = await requireAdmin();
    saveFrom(formData);
    const results = await sendTestNotification(admin.username);
    const summary = results.map((r) => `${CHANNEL_LABELS[r.channel]}: ${r.detail}`).join(" · ");
    if (results.some((r) => !r.ok)) failed = summary;
    return `บันทึกแล้ว และส่งข้อความทดสอบ → ${summary}`;
  });
  return failed ? { error: `บันทึกแล้ว แต่ส่งข้อความทดสอบไม่สำเร็จ → ${failed}` } : state;
}

export type ChatSearchState = { error?: string; chats?: TelegramChat[] };

/** หา Chat ID ของ Telegram จากแชทที่เพิ่งส่งข้อความหาบอท */
export async function searchTelegramChats(_prev: ChatSearchState, formData: FormData): Promise<ChatSearchState> {
  try {
    await requireAdmin();
    return { chats: await findTelegramChats(field(formData, "telegramToken")) };
  } catch (err) {
    if (err instanceof UserError) return { error: err.message };
    throw err;
  }
}
