import "server-only";
import { blockersOf } from "../messages/service";
import { moveDay } from "./notebook";
import { planDay } from "./notebook-rules";
import { notify } from "../notify/service";
import { randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { serverEnv } from "@/lib/env";
import type { Meeting } from "@/generated/prisma/client";
import { normaliseEmail } from "../crypto";
import { notFromBlocked } from "./access";
import { closeMeeting, revokeMeetingAccess } from "../calls/live";
import { MAX_PICTURE_BYTES } from "../boards/service";
import { db } from "../db";
import { takeUpTo } from "../email/allowance";
import { queueEmails } from "../email/outbox";
import { meetingCancelledEmail, meetingInviteEmail } from "../mail";
import { cantComeLink, isAway } from "./absence";
import { newMeetingCode } from "./code";
import { describeWhen } from "./format";
import { buildIcs, changesFor, type IcsChange } from "./ics";
import {
  nextOf,
  occurrenceOn,
  occurrencesOf,
  plainStart,
  sameSeries,
  type DateChange,
  type Occurrence,
  type Series,
} from "./series";
import { utcToZoned, zonedToUtc, type Recurrence } from "./time";

const scryptAsync = promisify(scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

export const MAX_INVITES = 200;

export function meetingLink(code: string): string {
  return new URL(`/m/${code}`, serverEnv().APP_URL).toString();
}

export async function hashPasscode(passcode: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scryptAsync(passcode, salt, 32);
  return ["scrypt", salt.toString("base64url"), hash.toString("base64url")].join("$");
}

export async function checkPasscode(passcode: string, stored: string): Promise<boolean> {
  const [scheme, salt, hash] = stored.split("$");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64url");
  const actual = await scryptAsync(passcode, Buffer.from(salt, "base64url"), expected.length);
  return timingSafeEqual(actual, expected);
}

/** Insert with a fresh code, retrying on the (very unlikely) chance of a clash. */
export async function withUniqueCode<T>(create: (code: string) => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await create(newMeetingCode());
    } catch (error) {
      const clash = (error as { code?: string }).code === "P2002";
      if (!clash || attempt >= 4) throw error;
    }
  }
}

export async function createInstantMeeting(host: {
  id: string;
  name: string;
  timeZone?: string | null;
}): Promise<Meeting> {
  return withUniqueCode((code) =>
    db().meeting.create({
      data: {
        id: randomUUID(),
        code,
        hostId: host.id,
        title: `${host.name}'s meeting`,
        kind: "instant",
        durationMin: 60,
        // Notes belong to a day, and a day is the host's day.
        timeZone: host.timeZone ?? "UTC",
      },
    }),
  );
}

/** A call to try things out in, with a pretend student. Nobody else can come in (D-095). */
export async function createPracticeMeeting(host: {
  id: string;
  timeZone?: string | null;
}): Promise<Meeting> {
  return withUniqueCode((code) =>
    db().meeting.create({
      data: {
        id: randomUUID(),
        code,
        hostId: host.id,
        title: "Practice call",
        kind: "practice",
        durationMin: 60,
        allowGuests: false,
        timeZone: host.timeZone ?? "UTC",
      },
    }),
  );
}

export interface ScheduleInput {
  title: string;
  startsAt: Date;
  durationMin: number;
  timeZone: string;
  recurrence: Recurrence;
  lobby: "uninvited" | "everyone" | "nobody";
  allowGuests: boolean;
  /** Who may share their screen (SHARE-04). */
  screenShare: "everyone" | "host";
  /** undefined keeps the current passcode, "" removes it. */
  passcode?: string;
  /** Addresses the host typed. */
  invitees: string[];
  /** People picked by name, already checked to be reachable. The host never sees their address. */
  people?: { id: string; email: string }[];
}

type WithChanges = Meeting & { changes?: DateChange[] };

/** Who heard about a change by email, for the page to say so. */
export type Told = {
  invited: number;
  changed: number;
  removed: number;
  /** Did not get an email, because this person has caused so much of it today. */
  unsent: number;
};

export type Host = { id: string; name: string; email: string };

/** The address calendar files show when the person should not learn the host's own. */
function connectAddress(): string {
  const from = serverEnv().EMAIL_FROM;
  return /<([^>]+)>/.exec(from)?.[1] ?? from;
}

/** `hideHost`: people picked by name were never told an address, and must not learn one here. */
function icsFor(
  m: WithChanges,
  host: Host,
  attendees: string[],
  hideHost = false,
  only?: IcsChange,
) {
  return {
    id: m.id,
    title: m.title,
    startsAt: m.startsAt ?? m.createdAt,
    durationMin: m.durationMin,
    timeZone: m.timeZone,
    recurrence: m.recurrence as Recurrence,
    sequence: m.icsSequence,
    link: meetingLink(m.code),
    organizer: { name: host.name, email: hideHost ? connectAddress() : host.email },
    attendees,
    changes: changesFor(m),
    only,
  };
}

/**
 * The date a meeting is spoken of by: the one that is on or comes next, else its last known.
 * Beside "every week" only a date that is like the others tells the truth.
 */
function spokenOf(m: WithChanges, now = new Date()): Occurrence {
  return (
    nextOf({ ...m, changes: m.changes?.map((c) => ({ ...c, startsAt: null })) }, now) ?? {
      day: "",
      start: m.startsAt ?? m.createdAt,
      durationMin: m.durationMin,
      moved: false,
    }
  );
}

function whenOf(m: WithChanges, timeZone = m.timeZone): string {
  const next = spokenOf(m);
  return describeWhen(next.start, next.durationMin, timeZone, m.recurrence as Recurrence);
}

/** The clock each of these people reads, for those who have an account. */
async function clocksOf(emails: string[]): Promise<Map<string, string>> {
  const users = await db().user.findMany({
    where: { email: { in: emails }, timeZone: { not: null } },
    select: { email: true, timeZone: true },
  });
  return new Map(users.map((u) => [normaliseEmail(u.email), u.timeZone!]));
}

async function linkAccounts(emails: string[]): Promise<Map<string, string>> {
  if (emails.length === 0) return new Map();
  const users = await db().user.findMany({
    where: { email: { in: emails } },
    select: { id: true, email: true },
  });
  return new Map(users.map((u) => [normaliseEmail(u.email), u.id]));
}

/**
 * A repeating meeting gets a new time from its next date on. The dates it was held on stay in
 * everyone's calendar as they were, and single changes to dates that no longer exist go.
 */
async function startAgainFrom(previous: WithChanges, next: Series & { startsAt: Date }, now: Date) {
  if (previous.recurrence === "none") return;
  const prisma = db();
  const newDay = utcToZoned(next.startsAt, next.timeZone).date;
  // The one that is on now is held as well.
  const held = occurrencesOf(previous, new Date(now.getTime() - KEEP_DATES_MS), now, 200).filter(
    (o) => o.day < newDay && o.start <= now,
  );
  // A longer meeting on the same dates is no reason to bring back one that was cancelled.
  const stay = (previous.changes ?? []).flatMap((c) => {
    const there = plainStart(next, c.day);
    return there && there.getTime() === plainStart(previous, c.day)?.getTime() ? [c.day] : [];
  });
  await prisma.$transaction([
    prisma.meetingChange.deleteMany({
      where: {
        meetingId: previous.id,
        day: { notIn: stay },
        OR: [{ startsAt: null }, { startsAt: { gt: now } }, { day: { gte: newDay } }],
      },
    }),
    prisma.meetingChange.createMany({
      data: held.map((o) => ({
        meetingId: previous.id,
        day: o.day,
        startsAt: o.start,
        durationMin: o.durationMin,
      })),
      skipDuplicates: true,
    }),
  ]);
}

/** The time before, unless only the length is new. */
const otherThan = (was: Date, is: Date) => (was.getTime() === is.getTime() ? null : was);

/** How far back a calendar shows the dates of a repeat that was changed since. */
const KEEP_DATES_MS = 120 * 24 * 3_600_000;

/**
 * Create or update a scheduled meeting, then send calendar invitations. New people are invited.
 * People already invited hear of it only when something they can see is different. People taken
 * off the list are told that they need not come.
 */
export async function saveScheduledMeeting(
  host: Host,
  input: ScheduleInput,
  existingId?: string,
  /** For a new one, so that asking twice makes one meeting (once.ts). */
  newId?: string,
): Promise<{ meeting: Meeting; told: Told }> {
  const prisma = db();
  const typed = new Set(input.invitees.map(normaliseEmail));
  const picked = new Set((input.people ?? []).map((p) => normaliseEmail(p.email)));
  const invitees = [...new Set([...picked, ...typed])]
    .filter((e) => e !== normaliseEmail(host.email))
    .slice(0, MAX_INVITES);
  const passcodeHash =
    input.passcode === undefined
      ? undefined
      : input.passcode === ""
        ? null
        : await hashPasscode(input.passcode);
  const data = {
    title: input.title,
    startsAt: input.startsAt,
    durationMin: input.durationMin,
    timeZone: input.timeZone,
    recurrence: input.recurrence,
    lobby: input.lobby,
    allowGuests: input.allowGuests,
    screenShare: input.screenShare,
    ...(passcodeHash === undefined ? {} : { passcodeHash }),
  };

  let meeting: WithChanges;
  let removed: string[] = [];
  let before: string[] = [];
  let retimed = false;
  /** Said they could not come at the time it was. */
  let askAgain = new Set<string>();
  let previous: WithChanges | null = null;
  const byName = new Set([...picked].filter((e) => !typed.has(e)));
  if (existingId) {
    const current = await prisma.meeting.findFirst({
      where: { id: existingId, hostId: host.id, status: "scheduled", kind: "scheduled" },
      include: { invites: { include: { absences: true } }, changes: true },
    });
    if (!current) throw new Error("not_found");
    previous = current;
    before = current.invites.map((i) => i.email);
    for (const i of current.invites) if (i.byName) byName.add(i.email);
    removed = before.filter((e) => !invitees.includes(e));
    retimed = !sameSeries(current, input);
    // An answer was about the time it was given for. A longer meeting is still at that time.
    if (!sameSeries(current, { ...input, durationMin: current.durationMin })) {
      askAgain = new Set(current.invites.filter((i) => i.absences.length > 0).map((i) => i.email));
      await prisma.meetingAbsence.deleteMany({ where: { invite: { meetingId: current.id } } });
    }
    const now = new Date();
    if (retimed) await startAgainFrom(current, input, now);
    meeting = await prisma.meeting.update({
      where: { id: existingId },
      data: {
        ...data,
        // The form shows the next date. When nothing moved, the meeting keeps its first one.
        ...(retimed ? {} : { startsAt: current.startsAt }),
        icsSequence: { increment: 1 },
      },
      include: { changes: true },
    });
    await moveDay(meeting.id, planDay(current, now), planDay(meeting, now));
    await prisma.meetingInvite.deleteMany({
      where: { meetingId: meeting.id, email: { in: removed } },
    });
    await revokeMeetingAccess(meeting.id, [...(await linkAccounts(removed)).values()]);
  } else {
    meeting = await withUniqueCode((code) =>
      prisma.meeting.create({
        data: { id: newId ?? randomUUID(), code, hostId: host.id, kind: "scheduled", ...data },
      }),
    );
  }

  const accounts = await linkAccounts(invitees);
  const inviteIds = new Map<string, string>();
  for (const email of invitees) {
    const { id } = await prisma.meetingInvite.upsert({
      where: { meetingId_email: { meetingId: meeting.id, email } },
      create: {
        id: randomUUID(),
        meetingId: meeting.id,
        email,
        userId: accounts.get(email) ?? null,
        byName: byName.has(email),
      },
      update: { userId: accounts.get(email) ?? null },
      select: { id: true },
    });
    inviteIds.set(email, id);
  }

  // People who blocked the host hear nothing from them, by email either. The host is not told.
  const silent = await blockersOf(host.id, [...invitees, ...removed]);

  const clocks = await clocksOf([...invitees, ...removed]);
  const added = invitees.filter((e) => !before.includes(e));
  // A new lobby rule is nothing to write to forty people about. A new time or name is.
  const stayed =
    retimed || previous?.title !== meeting.title ? invitees.filter((e) => before.includes(e)) : [];
  const [changedMail, removedMail] = [
    await takeUpTo("meeting", host.id, stayed.length),
    await takeUpTo("cancel", host.id, removed.length),
  ];
  await queueEmails(
    [...added, ...stayed.slice(0, changedMail)]
      .filter((e) => !silent.has(e))
      .map((to) => ({
        kind: "meeting_invite" as const,
        about: `meeting:${meeting.id}`,
        email: meetingInviteEmail(to, {
          title: meeting.title,
          host: host.name,
          when: whenOf(meeting, clocks.get(to)),
          link: meetingLink(meeting.code),
          code: meeting.code,
          oldWhen:
            retimed && previous && before.includes(to) ? whenOf(previous, clocks.get(to)) : null,
          changed: before.includes(to),
          cantCome: cantComeLink(inviteIds.get(to)!),
          askAgain: askAgain.has(to),
          passcode: meeting.passcodeHash !== null,
          // Each person's file names only them: guests do not get each other's addresses.
          ics: buildIcs(icsFor(meeting, host, [to], byName.has(to)), "REQUEST"),
        }),
      })),
  );
  // In-app notice for people with accounts who were newly invited (they also get the email).
  // The meeting page is the same for all of these, so an earlier notice never tells an old time.
  const told = (emails: string[]) =>
    emails.map((e) => accounts.get(e)).filter((x): x is string => Boolean(x));
  const next = spokenOf(meeting);
  const time = {
    start: next.start,
    durationMin: next.durationMin,
    recurrence: meeting.recurrence,
  };
  if (retimed && previous) {
    await notify(told(stayed), {
      type: "meeting_invite",
      title: `New time for ${meeting.title}`,
      when: { ...time, was: otherThan(spokenOf(previous).start, next.start) },
      href: `/m/${meeting.code}`,
      actorId: host.id,
    });
  }
  await notify(told(added), {
    type: "meeting_invite",
    title: `${host.name} invited you to ${meeting.title}`,
    when: time,
    href: `/m/${meeting.code}`,
    actorId: host.id,
  });
  // For people taken off the list: the time they knew, which may just have changed.
  const theirs = { ...(previous ?? meeting), icsSequence: meeting.icsSequence };
  await queueEmails(
    removed
      .slice(0, removedMail)
      .filter((e) => !silent.has(e))
      .map((to) => ({
        kind: "meeting_cancelled" as const,
        about: `meeting:${meeting.id}`,
        email: meetingCancelledEmail(to, {
          title: theirs.title,
          host: host.name,
          when: whenOf(theirs, clocks.get(to)),
          uninvited: true,
          ics: buildIcs(icsFor(theirs, host, [to], byName.has(to)), "CANCEL"),
        }),
      })),
  );
  return {
    meeting,
    // People who blocked the host are counted, so that the count never tells on them.
    told: {
      invited: added.length,
      changed: changedMail,
      removed: removedMail,
      unsent: stayed.length - changedMail + (removed.length - removedMail),
    },
  };
}

/**
 * One date of a repeating meeting, moved to another time or (`to` is null) left out. The other
 * dates stay as they are. Moving it to where the repeat has it puts everything back.
 */
export async function changeOneDate(
  host: Host,
  id: string,
  day: string,
  to: { startsAt: Date; durationMin: number } | null,
): Promise<
  { ok: true; told: number; unsent: number } | { ok: false; why: "not_found" | "past" | "same" }
> {
  const prisma = db();
  const m = await prisma.meeting.findFirst({
    where: {
      id,
      hostId: host.id,
      status: "scheduled",
      kind: "scheduled",
      recurrence: { not: "none" },
    },
    include: { invites: true, changes: true },
  });
  const plain = m && plainStart(m, day);
  if (!m || !plain) return { ok: false, why: "not_found" };
  const now = new Date();
  const was = occurrenceOn(m, day);
  const endOf = (o: { start: Date; durationMin: number }) =>
    o.start.getTime() + o.durationMin * 60_000;
  if (endOf(was ?? { start: plain, durationMin: m.durationMin }) <= now.getTime())
    return { ok: false, why: "past" };
  if (to && to.startsAt.getTime() < now.getTime() - 5 * 60_000) return { ok: false, why: "past" };
  if (
    to ? was?.start.getTime() === to.startsAt.getTime() && was.durationMin === to.durationMin : !was
  )
    return { ok: false, why: "same" };

  const asEver =
    to && to.startsAt.getTime() === plain.getTime() && to.durationMin === m.durationMin;
  const values = { startsAt: to?.startsAt ?? null, durationMin: to?.durationMin ?? null };
  await (asEver
    ? prisma.meetingChange.deleteMany({ where: { meetingId: id, day } })
    : prisma.meetingChange.upsert({
        where: { meetingId_day: { meetingId: id, day } },
        create: { meetingId: id, day, ...values },
        update: values,
      }));
  const after = await prisma.meeting.update({
    where: { id },
    data: { icsSequence: { increment: 1 } },
    include: { changes: true },
  });
  // The plan goes where its date goes. What was planned for a date that is left out is for the next.
  const zoned = (d: Date) => utcToZoned(d, m.timeZone).date;
  if (to && was) await moveDay(id, zoned(was.start), zoned(to.startsAt));
  else await moveDay(id, planDay(m, now), planDay(after, now));

  const emails = m.invites.map((i) => i.email);
  const [silent, clocks, accounts] = await Promise.all([
    blockersOf(host.id, emails),
    clocksOf(emails),
    linkAccounts(emails),
  ]);
  const only = {
    was: plain,
    startsAt: to?.startsAt ?? null,
    durationMin: to?.durationMin ?? m.durationMin,
  };
  const said = (o: { start: Date; durationMin: number }, email: string) =>
    describeWhen(o.start, o.durationMin, clocks.get(email) ?? m.timeZone);
  const old = was ?? { start: plain, durationMin: m.durationMin };
  const mail = await takeUpTo(to ? "meeting" : "cancel", host.id, m.invites.length);
  await queueEmails(
    m.invites
      .slice(0, mail)
      .filter((i) => !silent.has(i.email))
      .map(({ id: inviteId, email, byName }) => {
        const ics = buildIcs(icsFor(after, host, [email], byName, only), to ? "REQUEST" : "CANCEL");
        return to
          ? {
              kind: "meeting_invite" as const,
              about: `meeting:${id}`,
              email: meetingInviteEmail(email, {
                title: m.title,
                host: host.name,
                when: said({ start: to.startsAt, durationMin: to.durationMin }, email),
                oldWhen: said(old, email),
                oneDate: true,
                back: !was,
                cantCome: cantComeLink(inviteId, day),
                link: meetingLink(m.code),
                code: m.code,
                passcode: m.passcodeHash !== null,
                ics,
              }),
            }
          : {
              kind: "meeting_cancelled" as const,
              about: `meeting:${id}`,
              email: meetingCancelledEmail(email, {
                title: m.title,
                host: host.name,
                when: said(old, email),
                oneDate: true,
                ics,
              }),
            };
      }),
  );
  await notify([...accounts.values()], {
    type: "meeting_invite",
    title: !to
      ? `${m.title} is cancelled for one date`
      : was
        ? `${m.title} is at another time once`
        : `${m.title} takes place after all`,
    when: to
      ? {
          start: to.startsAt,
          durationMin: to.durationMin,
          was: was && was.start.getTime() !== to.startsAt.getTime() ? was.start : null,
        }
      : { start: old.start, durationMin: old.durationMin },
    href: `/m/${m.code}`,
    actorId: host.id,
  });
  return { ok: true, told: mail, unsent: m.invites.length - mail };
}

export async function cancelMeeting(host: Host, id: string): Promise<{ unsent: number } | null> {
  const prisma = db();
  const meeting = await prisma.meeting.findFirst({
    where: { id, hostId: host.id, status: "scheduled" },
    include: { invites: true, changes: true },
  });
  if (!meeting) return null;
  const updated = await prisma.meeting.update({
    where: { id },
    // A link that was used is a meeting that is over, with its notes and board to look back at.
    data: {
      status: meeting.kind === "instant" && (await wasUsed(id, host.id)) ? "ended" : "cancelled",
      icsSequence: { increment: 1 },
    },
  });
  await closeMeeting(updated);
  let unsent = 0;
  if (meeting.kind === "scheduled") {
    const silent = await blockersOf(
      host.id,
      meeting.invites.map((i) => i.email),
    );
    const next = spokenOf(meeting);
    const clocks = await clocksOf(meeting.invites.map((i) => i.email));
    await notify([...(await linkAccounts(meeting.invites.map((i) => i.email))).values()], {
      type: "meeting_invite",
      title: `${meeting.title} was cancelled`,
      when: {
        start: next.start,
        durationMin: next.durationMin,
        recurrence: meeting.recurrence,
      },
      href: `/m/${meeting.code}`,
      actorId: host.id,
    });
    const mail = await takeUpTo("cancel", host.id, meeting.invites.length);
    unsent = meeting.invites.length - mail;
    await queueEmails(
      meeting.invites
        .slice(0, mail)
        .filter((i) => !silent.has(i.email))
        .map(({ email: to, byName }) => ({
          kind: "meeting_cancelled" as const,
          about: `meeting:${meeting.id}`,
          email: meetingCancelledEmail(to, {
            title: meeting.title,
            host: host.name,
            when: whenOf(meeting, clocks.get(to)),
            ics: buildIcs(icsFor(updated, host, [to], byName), "CANCEL"),
          }),
        })),
    );
  }
  return { unsent };
}

async function wasUsed(meetingId: string, hostId: string): Promise<boolean> {
  const [others, days] = await Promise.all([
    db().meetingVisit.count({ where: { meetingId, userId: { not: hostId } } }),
    db().meetingDay.count({ where: { meetingId } }),
  ]);
  return others + days > 0;
}

/** The .ics file a host or invitee can download. */
export function meetingIcs(
  meeting: WithChanges,
  host: Host,
  attendees: string[],
  hideHost: boolean,
): string {
  return buildIcs(
    icsFor(meeting, host, attendees, hideHost),
    meeting.status === "cancelled" ? "CANCEL" : "REQUEST",
  );
}

export interface UpcomingMeeting {
  id: string;
  code: string;
  title: string;
  kind: string;
  start: Date;
  durationMin: number;
  recurrence: Recurrence;
  isHost: boolean;
  hostId: string;
  hostName: string;
  inviteCount: number;
  breakoutCount: number;
  /** The day of the repeat this date stands for. */
  day: string;
  /** This person said that they cannot come on this date. */
  away: boolean;
}

/**
 * Meetings to show on Home: scheduled ones the person hosts or was invited to whose current or
 * next occurrence has not ended, plus instant meetings they started in the last 8 hours.
 */
export async function upcomingFor(
  user: { id: string; email: string },
  now = new Date(),
): Promise<UpcomingMeeting[]> {
  const email = normaliseEmail(user.email);
  const dayAgo = new Date(now.getTime() - 24 * 3_600_000);
  const prisma = db();
  // Only what can still be on: repeats, meetings that began within a day (the longest a meeting
  // lasts) or later, and instant meetings from the last 8 hours.
  const open = {
    status: "scheduled",
    OR: [
      { kind: "scheduled", recurrence: { not: "none" } },
      { kind: "scheduled", startsAt: { gte: dayAgo } },
      { kind: "instant", createdAt: { gte: new Date(now.getTime() - 8 * 3_600_000) } },
    ],
  };
  // Two small questions, each answered from an index. Asked as one, the database reads every
  // meeting and every invitation there is.
  const invited = await prisma.meetingInvite.findMany({
    where: {
      OR: [{ userId: user.id }, { email }],
      // Someone the person blocked cannot put things on their Home.
      meeting: { ...open, host: { blockedBy: { none: { blockerId: user.id } } } },
    },
    select: { meetingId: true, absences: true },
    orderBy: { createdAt: "desc" },
    take: 500,
  });
  const rows = await prisma.meeting.findMany({
    where: {
      AND: [open, { OR: [{ hostId: user.id }, { id: { in: invited.map((i) => i.meetingId) } }] }],
    },
    include: { host: { select: { name: true } }, changes: true },
    take: 500,
    orderBy: [{ recurrence: "asc" }, { startsAt: "asc" }],
  });
  const counts = await prisma.meetingInvite.groupBy({
    by: ["meetingId"],
    where: { meetingId: { in: rows.map((m) => m.id) } },
    _count: true,
  });
  const invites = new Map(counts.map((c) => [c.meetingId, c._count]));
  const said = new Map(invited.map((i) => [i.meetingId, i.absences]));
  const out: UpcomingMeeting[] = [];
  for (const m of rows) {
    let day = "";
    let start: Date | null;
    let durationMin = m.durationMin;
    if (m.kind === "instant") {
      start =
        m.hostId === user.id && now.getTime() - m.createdAt.getTime() < 8 * 3_600_000
          ? m.createdAt
          : null;
    } else {
      const next = nextOf(m, now);
      start = next?.start ?? null;
      day = next?.day ?? "";
      durationMin = next?.durationMin ?? durationMin;
    }
    if (!start) continue;
    out.push({
      id: m.id,
      code: m.code,
      title: m.title,
      kind: m.kind,
      start,
      durationMin,
      recurrence: m.recurrence as Recurrence,
      isHost: m.hostId === user.id,
      hostId: m.hostId,
      hostName: m.host.name,
      inviteCount: invites.get(m.id) ?? 0,
      breakoutCount: m.breakoutCount,
      day,
      away: isAway(said.get(m.id), { day, start }),
    });
  }
  return out.sort((a, b) => a.start.getTime() - b.start.getTime());
}

export interface PastMeeting {
  /** A repeating meeting stands here once for each day the person was there. */
  key: string;
  id: string;
  title: string;
  at: Date;
  /** Which day of a repeating meeting this is, in the meeting's time zone. */
  day: string | null;
  isHost: boolean;
  hostId: string;
  hostName: string;
  /** Someone without an account came along, whose name is not kept with a day. */
  guests: boolean;
  board: { id: string; editedAt: string } | null;
}

/** How many past meetings a page shows. */
const PAST_SHOWN = 50;

/** Meetings that are over: ones the person was in, and ones they planned. Newest first. */
export async function pastFor(user: { id: string }, now = new Date()): Promise<PastMeeting[]> {
  const prisma = db();
  const select = {
    id: true,
    title: true,
    kind: true,
    status: true,
    hostId: true,
    startsAt: true,
    durationMin: true,
    recurrence: true,
    timeZone: true,
    updatedAt: true,
    host: { select: { name: true } },
    changes: true,
    board: { select: { id: true, ownerId: true, editedAt: true, sizeBytes: true } },
  } as const;
  const [been, planned, visits] = await Promise.all([
    prisma.meetingAttendee.findMany({
      where: {
        userId: user.id,
        state: { in: ["admitted", "ended"] },
        meeting: {
          kind: { notIn: ["call", "practice"] },
          status: { not: "cancelled" },
          AND: [{ OR: [{ recurrence: "none" }, { status: "ended" }] }, notFromBlocked(user.id)],
        },
      },
      orderBy: { updatedAt: "desc" },
      take: PAST_SHOWN,
      select: { state: true, updatedAt: true, meeting: { select } },
    }),
    prisma.meeting.findMany({
      where: {
        hostId: user.id,
        kind: "scheduled",
        status: "scheduled",
        recurrence: "none",
        startsAt: { lt: now },
      },
      orderBy: { startsAt: "desc" },
      take: PAST_SHOWN,
      select,
    }),
    // A repeating meeting goes on, and the days it was held on are over all the same.
    prisma.meetingVisit.findMany({
      where: {
        userId: user.id,
        meeting: {
          OR: [
            { recurrence: { not: "none" } },
            // It repeated once, and those dates were held all the same.
            { changes: { some: { startsAt: { not: null } } } },
          ],
          status: "scheduled",
          // A class meeting belongs to the class: people who left it see nothing of it.
          AND: [
            {
              OR: [
                { classroom: { is: null } },
                { classroom: { members: { some: { userId: user.id, state: "active" } } } },
              ],
            },
            notFromBlocked(user.id),
          ],
          attendees: { none: { userId: user.id, state: { in: ["removed", "denied"] } } },
        },
      },
      orderBy: { day: "desc" },
      take: PAST_SHOWN,
      select: { day: true, meeting: { select } },
    }),
  ]);
  type Row = (typeof planned)[number];
  const out = new Map<string, PastMeeting>();
  const pictured = new Set<string>();
  const add = (m: Row, at: Date, day: string | null = null) => {
    const key = day ? `${m.id} ${day}` : m.id;
    if (out.has(key)) return;
    const b = m.board;
    // One drawing for all the days of a repeat: it stands with the newest of them.
    const shown =
      b?.editedAt &&
      b.ownerId === user.id &&
      b.sizeBytes > 0 &&
      b.sizeBytes <= MAX_PICTURE_BYTES &&
      !pictured.has(m.id);
    if (shown) pictured.add(m.id);
    out.set(key, {
      key,
      id: m.id,
      title: m.title,
      at,
      day,
      isHost: m.hostId === user.id,
      hostId: m.hostId,
      hostName: m.host.name,
      guests: false,
      board: shown ? { id: b.id, editedAt: b.editedAt!.toISOString() } : null,
    });
  };
  const endOf = (m: Row, start: Date) => start.getTime() + m.durationMin * 60_000;
  for (const a of been) {
    const m = a.meeting;
    const oneOff = m.kind === "scheduled" && m.recurrence === "none" && m.startsAt;
    const at = oneOff ? m.startsAt! : a.updatedAt;
    // Still listed under "Coming up" while it can be going on.
    if (a.state !== "ended" && m.status !== "ended" && endOf(m, at) > now.getTime()) continue;
    if (oneOff && endOf(m, at) > now.getTime()) continue;
    add(m, at);
  }
  for (const m of planned) if (endOf(m, m.startsAt!) <= now.getTime()) add(m, m.startsAt!);
  for (const v of visits) {
    const m = v.meeting;
    const about = zonedToUtc(v.day, "12:00", m.timeZone);
    if (!about) continue;
    // The date that was held on that day, wherever the repeat has it now.
    const held = occurrencesOf(
      m,
      new Date(about.getTime() - 14 * 3_600_000),
      new Date(about.getTime() + 14 * 3_600_000),
    ).find((o) => utcToZoned(o.start, m.timeZone).date === v.day);
    if (held && held.start.getTime() + held.durationMin * 60_000 > now.getTime()) continue;
    // The one date of a meeting that does not repeat stands there already.
    if (m.recurrence === "none" && !held?.moved) continue;
    add(m, held?.start ?? about, v.day);
  }
  const list = [...out.values()]
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, PAST_SHOWN);
  const guests = await prisma.meetingAttendee.findMany({
    where: {
      meetingId: { in: list.filter((m) => m.isHost).map((m) => m.id) },
      userId: null,
      state: { in: ["admitted", "ended"] },
    },
    distinct: ["meetingId"],
    select: { meetingId: true },
  });
  const withGuests = new Set(guests.map((g) => g.meetingId));
  return list.map((m) => ({ ...m, guests: withGuests.has(m.id) }));
}
