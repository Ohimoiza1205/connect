"use server";
import { onceId } from "../once";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { audit } from "@/server/audit";
import { copyBoard } from "@/server/boards/service";
import { normaliseEmail } from "@/server/crypto";
import { parseClassInput } from "@/server/classes/code";
import { endMeeting } from "@/server/calls/attendees";
import { occupied } from "@/server/calls/session";
import { db } from "@/server/db";
import { PEOPLE_TO_PICK, peopleFor } from "@/server/home/people";
import { joinProblem, parseJoinInput } from "@/server/meetings/code";
import { plainStart } from "@/server/meetings/series";
import { REPEAT_KINDS, WEEKDAYS, makeRepeat, repeatsOn } from "@/lib/repeat";
import { firstDayOf, isTimeZone, zonedToUtc } from "@/server/meetings/time";
import {
  MAX_INVITES,
  cancelMeeting,
  changeOneDate,
  createInstantMeeting,
  createPracticeMeeting,
  saveScheduledMeeting,
  type Told,
} from "@/server/meetings/service";
import { CHANGES_PER_DAY, INVITES_PER_DAY, NEW_ITEMS_PER_HOUR, SLOW_DOWN } from "@/server/limits";
import { invitesLeftText, mailLeft, takeMail } from "@/server/email/allowance";
import { askedTooOften } from "@/server/email/per-address";
import { consume, reserve } from "@/server/rate";
import { contactDecision, isBlocked } from "@/server/messages/service";
import { requireActiveUser } from "@/server/session";
import { closeTip } from "@/server/close-tip";

export type MeetingFormState = { error?: string; field?: string; typed?: string };

/** New meeting: start one now and go straight to it (F3, two clicks). */
export async function startInstantMeeting() {
  const { user } = await requireActiveUser();
  if (!(await consume(`new-meeting:${user.id}`, NEW_ITEMS_PER_HOUR, 3600))) {
    redirect("/meetings?slow=1");
  }
  const meeting = await createInstantMeeting(user);
  await audit("meeting_created", {
    actorId: user.id,
    targetId: meeting.id,
    headers: await headers(),
    meta: { kind: "instant" },
  });
  redirect(`/m/${meeting.code}`);
}

/** A call with a pretend student, to try everything before the first lesson (D-095). */
export async function startPractice() {
  const { user } = await requireActiveUser();
  if (!(await consume(`new-meeting:${user.id}`, NEW_ITEMS_PER_HOUR, 3600))) {
    redirect("/meetings?slow=1");
  }
  redirect(`/m/${(await createPracticeMeeting(user)).code}`);
}

/** Join box on Home: accepts a link or a code. */
export async function joinByCode(
  _prev: MeetingFormState,
  formData: FormData,
): Promise<MeetingFormState> {
  await requireActiveUser();
  const typed = String(formData.get("code") ?? "");
  const code = parseJoinInput(typed);
  const classCode = code ? null : parseClassInput(typed);
  if (classCode) redirect(`/classes/join/${classCode}`);
  if (!code) {
    return { error: joinProblem(typed), typed: typed.slice(0, 500) };
  }
  redirect(`/m/${code}`);
}

const emailList = z
  .string()
  .max(20_000)
  .transform((raw) =>
    raw
      .split(/[\s,;]+/)
      .map((e) => e.trim())
      .filter(Boolean),
  )
  .pipe(
    z
      .array(z.email("One of the invite addresses is not a valid email."))
      .max(MAX_INVITES, `You can invite up to ${MAX_INVITES} people.`),
  );

const scheduleSchema = z.object({
  id: z.string().max(64).optional(),
  title: z
    .string()
    .trim()
    .min(1, "Please give the meeting a title.")
    .max(120, "That title is too long."),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Please choose a date."),
  time: z.string().regex(/^\d{2}:\d{2}$/, "Please choose a start time."),
  durationMin: z.coerce
    .number()
    .int()
    .min(5)
    .max(24 * 60),
  timeZone: z.string().refine(isTimeZone, "Please choose a time zone from the list."),
  recurrence: z.enum(REPEAT_KINDS),
  until: z
    .string()
    .regex(/^(\d{4}-\d{2}-\d{2})?$/, "Please choose a date.")
    .default(""),
  lobby: z.enum(["uninvited", "everyone", "nobody"]),
  allowGuests: z.literal("on").optional(),
  hostOnlyShare: z.literal("on").optional(),
  passcodeMode: z.enum(["keep", "off", "set"]).default("off"),
  passcode: z.string().max(64).optional(),
  invitees: emailList,
});

/** People picked by name: only ones this person may reach now, whatever the browser sent. */
async function pickedPeople(
  user: { id: string; isMinor?: boolean | null },
  ids: string[],
  meetingId: string | undefined,
) {
  if (ids.length === 0) return [];
  const [reachable, already] = await Promise.all([
    peopleFor(user, PEOPLE_TO_PICK),
    // Someone picked earlier stays invited when the host changes something else, unless the two may
    // not reach each other any more: a renamed meeting is a message too (D-063). Someone who blocked
    // the host stays on the list as well, hears nothing and does not see it: a name that vanished
    // by itself would tell the host.
    meetingId
      ? db().meetingInvite.findMany({
          where: { meetingId, byName: true, meeting: { hostId: user.id } },
          select: { userId: true },
        })
      : [],
  ]);
  const allowed = new Set(reachable.map((p) => p.id));
  await Promise.all(
    already.map(async ({ userId }) => {
      if (!userId || allowed.has(userId) || !ids.includes(userId)) return;
      if ((await contactDecision(user.id, userId)).ok || (await isBlocked(userId, user.id)))
        allowed.add(userId);
    }),
  );
  return db().user.findMany({
    where: { id: { in: ids.filter((id) => allowed.has(id)).slice(0, MAX_INVITES) } },
    select: { id: true, email: true },
  });
}

export async function saveMeeting(
  _prev: MeetingFormState,
  formData: FormData,
): Promise<MeetingFormState> {
  const { user } = await requireActiveUser();
  const raw = Object.fromEntries(formData);
  const parsed = scheduleSchema.safeParse({ ...raw, invitees: raw.invitees ?? "" });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return {
      error: issue?.message ?? "Please check the form.",
      field: String(issue?.path[0] ?? ""),
    };
  }
  const v = parsed.data;
  const before = v.id
    ? await db().meeting.findFirst({
        where: { id: v.id, hostId: user.id },
        select: { recurrence: true },
      })
    : null;
  const recurrence = makeRepeat(
    v.recurrence,
    v.date,
    WEEKDAYS.filter((d) => raw[`on${d}`] === "on"),
    v.until || null,
    before?.recurrence,
  );
  const firstDay = firstDayOf(recurrence, v.date);
  if (recurrence !== "none" && !repeatsOn(recurrence, firstDay, new Date(`${firstDay}T00:00:00Z`)))
    return { error: "It ends before it begins. Please pick a later last date.", field: "until" };
  const startsAt = zonedToUtc(firstDay, v.time, v.timeZone);
  if (!startsAt) return { error: "That date or time does not exist.", field: "date" };
  if (!v.id && startsAt.getTime() < Date.now() - 5 * 60_000) {
    return { error: "That time has already passed. Please pick a later time.", field: "date" };
  }
  let passcode: string | undefined;
  if (v.passcodeMode === "off") passcode = "";
  if (v.passcodeMode === "set") {
    passcode = (v.passcode ?? "").trim();
    if (!/^[A-Za-z0-9]{4,20}$/.test(passcode)) {
      return { error: "A passcode needs 4 to 20 letters or numbers.", field: "passcode" };
    }
  }
  const input = {
    title: v.title,
    startsAt,
    durationMin: v.durationMin,
    timeZone: v.timeZone,
    recurrence,
    lobby: v.lobby,
    allowGuests: v.allowGuests === "on",
    screenShare: v.hostOnlyShare === "on" ? ("host" as const) : ("everyone" as const),
    passcode,
    invitees: v.invitees,
    people: await pickedPeople(
      user,
      formData.getAll("people").filter((x): x is string => typeof x === "string"),
      v.id || undefined,
    ),
  };
  // Sent again because the first answer got lost: it is there, and everyone was invited.
  const newId = onceId("meeting", user.id, formData.get("once"), JSON.stringify(input));
  if (
    !v.id &&
    (await db().meeting.findFirst({ where: { id: newId, hostId: user.id }, select: { id: true } }))
  )
    redirect(`/meetings/${newId}`);
  if (!(await consume(`save-meeting:${user.id}`, NEW_ITEMS_PER_HOUR, 3600))) {
    return { error: SLOW_DOWN };
  }
  // New people count against the day's invitations. People already invited get an email about each
  // change, so changes to one meeting have a limit of their own.
  const already = v.id
    ? (
        await db().meetingInvite.findMany({
          where: { meeting: { id: v.id, hostId: user.id } },
          select: { email: true },
        })
      ).map((i) => i.email)
    : [];
  const added = [
    ...new Set(
      [...v.invitees, ...input.people.map((p) => p.email)]
        .map(normaliseEmail)
        .filter((e) => !already.includes(e)),
    ),
  ];
  if (v.id && !(await consume(`change-meeting:${user.id}:${v.id}`, CHANGES_PER_DAY, 86_400))) {
    return { error: "This meeting was changed very often today. Please try again tomorrow." };
  }
  const left = await mailLeft("meeting", user.id);
  if (added.length > left) return { error: invitesLeftText(left), field: "invitees" };
  const often = await askedTooOften(user.id, added);
  if (often) {
    return { error: `You have invited ${often} very often today.`, field: "invitees" };
  }
  if (
    !(await takeMail("meeting", user.id, added.length)) ||
    !(await reserve(`invites:${user.id}`, INVITES_PER_DAY, 86_400, added.length))
  ) {
    return { error: invitesLeftText(0), field: "invitees" };
  }
  let id: string;
  let told: Told;
  try {
    const saved = await saveScheduledMeeting(user, input, v.id || undefined, newId);
    id = saved.meeting.id;
    told = saved.told;
  } catch (error) {
    if (error instanceof Error && error.message === "not_found") {
      return { error: "This meeting can no longer be changed." };
    }
    throw error;
  }
  await audit(v.id ? "meeting_updated" : "meeting_created", {
    actorId: user.id,
    targetId: id,
    headers: await headers(),
    meta: { kind: "scheduled", invites: v.invitees.length + input.people.length },
  });
  revalidatePath("/home");
  revalidatePath("/meetings");
  redirect(
    `/meetings/${id}?saved=${told.invited}-${told.changed}-${told.removed}${told.unsent ? `&unsent=${told.unsent}` : ""}`,
  );
}

const oneDateSchema = z.object({
  id: z.string().max(64),
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Please choose a date."),
  time: z.string().regex(/^\d{2}:\d{2}$/, "Please choose a start time."),
  durationMin: z.coerce
    .number()
    .int()
    .min(5)
    .max(24 * 60),
});

const GONE = "This date can no longer be changed.";

async function oneDate(
  user: { id: string; name: string; email: string },
  id: string,
  day: string,
  to: { startsAt: Date; durationMin: number } | null,
): Promise<MeetingFormState | { told: number; unsent: number }> {
  if (!(await consume(`change-meeting:${user.id}:${id}`, CHANGES_PER_DAY, 86_400))) {
    return { error: "This meeting was changed very often today. Please try again tomorrow." };
  }
  const done = await changeOneDate(user, id, day, to);
  if (!done.ok) {
    if (done.why === "same") return { told: 0, unsent: 0 };
    return {
      error:
        done.why === "past" && to
          ? "That time has already passed. Please pick a later time."
          : GONE,
      field: done.why === "past" ? "date" : undefined,
    };
  }
  await audit("meeting_updated", {
    actorId: user.id,
    targetId: id,
    headers: await headers(),
    meta: { kind: "one_date", invites: done.told },
  });
  revalidatePath("/home");
  revalidatePath("/meetings");
  return { told: done.told, unsent: done.unsent };
}

/** What the meeting's page says about who heard of it. */
const heard = (d: { told: number; unsent: number }) =>
  `?saved=0-${d.told}-0${d.unsent ? `&unsent=${d.unsent}` : ""}`;

/** Move one date of a repeating meeting (D-065). */
export async function saveOneDate(
  _prev: MeetingFormState,
  formData: FormData,
): Promise<MeetingFormState> {
  const { user } = await requireActiveUser();
  const parsed = oneDateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return {
      error: issue?.message ?? "Please check the form.",
      field: String(issue?.path[0] ?? ""),
    };
  }
  const v = parsed.data;
  const m = await db().meeting.findFirst({
    where: { id: v.id, hostId: user.id },
    select: { timeZone: true },
  });
  if (!m) return { error: GONE };
  const startsAt = zonedToUtc(v.date, v.time, m.timeZone);
  if (!startsAt) return { error: "That date or time does not exist.", field: "date" };
  const done = await oneDate(user, v.id, v.day, { startsAt, durationMin: v.durationMin });
  if (!("told" in done)) return done;
  redirect(`/meetings/${v.id}${heard(done)}`);
}

/** Leave out one date of a repeating meeting, or put it back as the repeat has it. */
export async function leaveOutDate(id: string, day: string, out: boolean) {
  const { user } = await requireActiveUser();
  const m = await db().meeting.findFirst({
    where: { id: String(id), hostId: user.id },
    select: { startsAt: true, durationMin: true, recurrence: true, timeZone: true },
  });
  if (!m) notFound();
  const plain = plainStart(m, String(day));
  if (!plain) redirect(`/meetings/${id}`);
  const done = await oneDate(
    user,
    String(id),
    String(day),
    out === true ? null : { startsAt: plain, durationMin: m.durationMin },
  );
  redirect(`/meetings/${id}${"told" in done ? heard(done) : "?late=1"}`);
}

/** Someone who was in a meeting keeps their own copy of its whiteboard. */
export async function keepBoardAction(boardId: string) {
  const { user } = await requireActiveUser();
  if (!(await consume(`board-copy:${user.id}`, 30, 3600))) redirect("/boards?slow=1");
  const copy = await copyBoard(boardId, user.id);
  if (!copy) notFound();
  redirect(`/boards/${copy.id}`);
}

export async function cancelMeetingAction(formData: FormData) {
  const { user } = await requireActiveUser();
  const id = String(formData.get("id") ?? "");
  const done = await cancelMeeting(user, id);
  if (done) {
    await audit("meeting_cancelled", { actorId: user.id, targetId: id, headers: await headers() });
  }
  revalidatePath("/home");
  revalidatePath("/meetings");
  redirect(`/meetings/${id}${done && done.unsent ? `?unsent=${done.unsent}` : ""}`);
}

/** Close a tip. "Don't show tips again" turns all tips off for this account (D-026). */
export async function dismissTip(formData: FormData) {
  const { user } = await requireActiveUser();
  await closeTip(user.id, String(formData.get("tipId") ?? ""), formData.get("never") === "on");
  revalidatePath("/", "layout");
}

/**
 * Ends meetings this person started with one press and that nobody is in any more. Only the ones
 * the page showed them, and never one that somebody is in after all.
 */
export async function endEmptyMeetings(ids: string[]) {
  const { user } = await requireActiveUser();
  const shown = z.array(z.uuid()).max(100).safeParse(ids);
  if (!shown.success) return;
  const open = await db().meeting.findMany({
    where: { id: { in: shown.data }, hostId: user.id, kind: "instant", status: "scheduled" },
  });
  for (const m of open) {
    if (!(await occupied(m))) await endMeeting(m);
  }
  revalidatePath("/", "layout");
}

/** Settings switch to bring tips back. */
export async function setTips(on: boolean) {
  const { user } = await requireActiveUser();
  on = on === true;
  const prisma = db();
  await prisma.user.update({ where: { id: user.id }, data: { tipsOff: !on } });
  if (on) await prisma.tipDismissal.deleteMany({ where: { userId: user.id } });
  revalidatePath("/", "layout");
}
