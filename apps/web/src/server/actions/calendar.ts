"use server";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { audit } from "@/server/audit";
import { feedUrl, resetCalendarToken, turnOffCalendarFeed } from "@/server/calendar/service";
import { requireActiveUser } from "@/server/session";

export type FeedState = { on: boolean; url?: string; message?: string; error?: string };

/**
 * "new" makes a new private feed address, so any older one stops working; "off" turns the
 * feed off (CAL-03). The address is returned once and never stored in plain text.
 */
export async function feedAction(_prev: FeedState, fd: FormData): Promise<FeedState> {
  const { user } = await requireActiveUser();
  revalidatePath("/calendar");
  if (fd.get("intent") === "off") {
    await turnOffCalendarFeed(user.id);
    return { on: false, message: "Turned off. The old address no longer works." };
  }
  const token = await resetCalendarToken(user.id);
  await audit("calendar_feed_reset", { actorId: user.id, headers: await headers() });
  return { on: true, url: feedUrl(token) };
}
