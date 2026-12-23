"use server";
import { revalidatePath } from "next/cache";
import { markRead, setEmailPreference } from "@/server/notify/service";
import { isNotificationType } from "@/server/notify/types";
import { requireActiveUser } from "@/server/session";

export async function markAllReadAction() {
  const { user } = await requireActiveUser();
  await markRead(user.id);
  revalidatePath("/", "layout");
}

/** Turns the email for one kind of notification on or off (NOT-02). */
export async function saveEmailPrefAction(type: string, on: boolean) {
  const { user } = await requireActiveUser();
  if (!isNotificationType(type)) return;
  await setEmailPreference(user.id, type, on === true);
  revalidatePath("/settings/notifications");
}
