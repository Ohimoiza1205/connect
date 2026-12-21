"use server";
import { revalidatePath } from "next/cache";
import type { FormResult } from "@/components/classes/action-form";
import { markRead, setEmailPreference } from "@/server/notify/service";
import { NOTIFICATION_TYPES, type NotificationType } from "@/server/notify/types";
import { requireActiveUser } from "@/server/session";

export async function markAllReadAction() {
  const { user } = await requireActiveUser();
  await markRead(user.id);
  revalidatePath("/", "layout");
}

/** Saves which notifications also come by email (NOT-02). Unlisted boxes mean off. */
export async function saveEmailPrefsAction(_prev: FormResult, fd: FormData): Promise<FormResult> {
  const { user } = await requireActiveUser();
  for (const type of Object.keys(NOTIFICATION_TYPES) as NotificationType[]) {
    await setEmailPreference(user.id, type, fd.get(`email:${type}`) === "on");
  }
  revalidatePath("/settings/notifications");
  return { ok: "Saved.", at: Date.now() };
}
