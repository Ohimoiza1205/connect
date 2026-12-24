"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { FormResult } from "@/components/classes/action-form";
import {
  BOOKING_AHEAD,
  BOOKING_BREAKS,
  BOOKING_LENGTHS,
  BOOKING_NOTICE,
  readHours,
} from "@/lib/booking";
import { WEEKDAYS } from "@/lib/repeat";
import { clip } from "@/server/classes/service";
import { book, renewBookingLink, saveBookingPage } from "@/server/meetings/booking";
import { isTimeZone } from "@/server/meetings/time";
import { consume } from "@/server/rate";
import { requireActiveUser } from "@/server/session";

const oneOf = (list: readonly number[]) =>
  z.coerce.number().refine((n) => list.includes(n), "Please check the form.");

const pageSchema = z.object({
  title: z.string().trim().min(1, "Give it a name.").max(80, "That name is too long."),
  durationMin: oneOf(BOOKING_LENGTHS),
  breakMin: oneOf(BOOKING_BREAKS),
  noticeHours: oneOf(BOOKING_NOTICE),
  daysAhead: oneOf(BOOKING_AHEAD),
});

/** Adults only: a page like this lets people the owner has never met ask for their time. */
async function adult() {
  const { user } = await requireActiveUser();
  if (user.isMinor) redirect("/meetings");
  return user;
}

export async function saveBookingPageAction(_prev: FormResult, fd: FormData): Promise<FormResult> {
  const user = await adult();
  const parsed = pageSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success)
    return { error: parsed.error.issues[0]?.message ?? "Please check the form." };
  const on = WEEKDAYS.filter((d) => fd.get(`on${d}`) === "on");
  const hours = readHours(
    Object.fromEntries(on.map((d) => [d, [fd.get(`from${d}`), fd.get(`to${d}`)]])),
  );
  if (on.length === 0) return { error: "Choose at least one day." };
  if (on.some((d) => !hours[d])) return { error: "Each day must end after it begins." };
  if (!(await consume(`booking-page:${user.id}`, 60, 3600)))
    return { error: "You changed this very often. Please wait a while." };
  const zone = user.timeZone;
  await saveBookingPage(user.id, {
    ...parsed.data,
    hours,
    timeZone: zone && isTimeZone(zone) ? zone : "UTC",
    open: fd.get("open") === "on",
  });
  revalidatePath("/meetings/booking");
  return { ok: "Saved.", at: Date.now() };
}

export async function renewBookingLinkAction() {
  const user = await adult();
  if (await consume(`booking-link:${user.id}`, 20, 3600)) await renewBookingLink(user.id);
  revalidatePath("/meetings/booking");
}

export async function bookAction(
  code: string,
  _prev: FormResult,
  fd: FormData,
): Promise<FormResult> {
  const { user } = await requireActiveUser();
  const at = fd.get("at");
  const start = typeof at === "string" && at ? new Date(at) : null;
  if (!start || Number.isNaN(start.getTime())) return { error: "Choose a time." };
  if (!(await consume(`book:${user.id}`, 20, 3600)))
    return { error: "You are booking many times. Please wait a while." };
  const about = fd.get("about");
  const r = await book(code, user, start, clip(typeof about === "string" ? about : "", 500) ?? "");
  if ("meetingId" in r) redirect(`/meetings/${r.meetingId}`);
  // A closed page is not drawn again: it would be gone before anyone read why.
  if (r.refused !== "gone") revalidatePath(`/book/${code}`);
  return {
    error: {
      gone: "This page is closed now.",
      taken: "Someone was faster. Please choose another time.",
      busy: "Many people are booking right now. Please try again.",
      enough: "You have three meetings booked here already.",
    }[r.refused],
  };
}
