import "server-only";
import { moveDay } from "./notebook";
import { planDay } from "./notebook-rules";
import { notify } from "../notify/service";
import { randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { serverEnv } from "@/lib/env";
import type { Meeting } from "@/generated/prisma/client";
import { normaliseEmail } from "../crypto";
import { closeMeeting, revokeMeetingAccess } from "../calls/live";
import { db } from "../db";
import { queueEmails } from "../email/outbox";
import { meetingCancelledEmail, meetingInviteEmail } from "../mail";
import { newMeetingCode } from "./code";
import { describeWhen } from "./format";
import { buildIcs } from "./ics";
import { currentOrNextStart, type Recurrence } from "./time";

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

export type Host = { id: string; name: string; email: string };

/** The address calendar files show when the person should not learn the host's own. */
function connectAddress(): string {
  const from = serverEnv().EMAIL_FROM;
  return /<([^>]+)>/.exec(from)?.[1] ?? from;
}

/** `hideHost`: people picked by name were never told an address, and must not learn one here. */
function icsFor(m: Meeting, host: Host, attendees: string[], hideHost = false) {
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
  };
}

function whenOf(m: Meeting): string {
  return describeWhen(
    m.startsAt ?? m.createdAt,
    m.durationMin,
    m.timeZone,
    m.recurrence as Recurrence,
  );
}

async function linkAccounts(emails: string[]): Promise<Map<string, string>> {
  if (emails.length === 0) return new Map();
  const users = await db().user.findMany({
    where: { email: { in: emails } },
    select: { id: true, email: true },
  });
  return new Map(users.map((u) => [normaliseEmail(u.email), u.id]));
}

/** Of these addresses, the ones whose owner blocked the host: they hear nothing, by email either. */
async function blockersOf(hostId: string, emails: string[]): Promise<Set<string>> {
  const rows = await db().userBlock.findMany({
    where: { blockedId: hostId, blocker: { email: { in: emails } } },
    select: { blocker: { select: { email: true } } },
  });
  return new Set(rows.map((r) => normaliseEmail(r.blocker.email)));
}

/**
 * Create or update a scheduled meeting, then send calendar invitations: new and existing
 * invitees get the updated invite, removed invitees get a cancellation.
 */
export async function saveScheduledMeeting(
  host: Host,
  input: ScheduleInput,
  existingId?: string,
): Promise<Meeting> {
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

  let meeting: Meeting;
  let removed: string[] = [];
  let before: string[] = [];
  /** The time people were told before, when it is another one now. */
  let oldWhen: string | null = null;
  let previous: Meeting | null = null;
  const byName = new Set([...picked].filter((e) => !typed.has(e)));
  if (existingId) {
    const current = await prisma.meeting.findFirst({
      where: { id: existingId, hostId: host.id, status: "scheduled", kind: "scheduled" },
      include: { invites: true },
    });
    if (!current) throw new Error("not_found");
    previous = current;
    before = current.invites.map((i) => i.email);
    for (const i of current.invites) if (i.byName) byName.add(i.email);
    removed = before.filter((e) => !invitees.includes(e));
    meeting = await prisma.meeting.update({
      where: { id: existingId },
      data: { ...data, icsSequence: { increment: 1 } },
    });
    if (whenOf(current) !== whenOf(meeting)) oldWhen = whenOf(current);
    const now = new Date();
    await moveDay(meeting.id, planDay(current, now), planDay(meeting, now));
    await prisma.meetingInvite.deleteMany({
      where: { meetingId: meeting.id, email: { in: removed } },
    });
    await revokeMeetingAccess(meeting.id, [...(await linkAccounts(removed)).values()]);
  } else {
    meeting = await withUniqueCode((code) =>
      prisma.meeting.create({
        data: { id: randomUUID(), code, hostId: host.id, kind: "scheduled", ...data },
      }),
    );
  }

  const accounts = await linkAccounts(invitees);
  for (const email of invitees) {
    await prisma.meetingInvite.upsert({
      where: { meetingId_email: { meetingId: meeting.id, email } },
      create: {
        id: randomUUID(),
        meetingId: meeting.id,
        email,
        userId: accounts.get(email) ?? null,
        byName: byName.has(email),
      },
      update: { userId: accounts.get(email) ?? null },
    });
  }

  // People who blocked the host hear nothing from them, by email either. The host is not told.
  const silent = await blockersOf(host.id, [...invitees, ...removed]);

  const when = whenOf(meeting);
  await queueEmails(
    invitees
      .filter((e) => !silent.has(e))
      .map((to) => ({
        kind: "meeting_invite" as const,
        about: `meeting:${meeting.id}`,
        email: meetingInviteEmail(to, {
          title: meeting.title,
          host: host.name,
          when,
          link: meetingLink(meeting.code),
          code: meeting.code,
          oldWhen: before.includes(to) ? oldWhen : null,
          passcode: meeting.passcodeHash !== null,
          // Each person's file names only them: guests do not get each other's addresses.
          ics: buildIcs(icsFor(meeting, host, [to], byName.has(to)), "REQUEST"),
        }),
      })),
  );
  // In-app notice for people with accounts who were newly invited (they also get the email).
  const added = invitees.filter((e) => !before.includes(e));
  // The meeting page is the same for all of these, so an earlier notice never tells an old time.
  const told = (emails: string[]) =>
    emails.map((e) => accounts.get(e)).filter((x): x is string => Boolean(x));
  if (oldWhen) {
    await notify(told(before.filter((e) => invitees.includes(e))), {
      type: "meeting_invite",
      title: `New time for ${meeting.title}`,
      body: `${when}. It was ${oldWhen}.`,
      href: `/m/${meeting.code}`,
      actorId: host.id,
    });
  }
  await notify(told(added), {
    type: "meeting_invite",
    title: `${host.name} invited you to ${meeting.title}`,
    body: when,
    href: `/m/${meeting.code}`,
    actorId: host.id,
  });
  // For people taken off the list: the time they knew, which may just have changed.
  const theirs = { ...(previous ?? meeting), icsSequence: meeting.icsSequence };
  await queueEmails(
    removed
      .filter((e) => !silent.has(e))
      .map((to) => ({
        kind: "meeting_cancelled" as const,
        about: `meeting:${meeting.id}`,
        email: meetingCancelledEmail(to, {
          title: theirs.title,
          host: host.name,
          when: whenOf(theirs),
          ics: buildIcs(icsFor(theirs, host, [to], byName.has(to)), "CANCEL"),
        }),
      })),
  );
  return meeting;
}

export async function cancelMeeting(host: Host, id: string): Promise<boolean> {
  const prisma = db();
  const meeting = await prisma.meeting.findFirst({
    where: { id, hostId: host.id, status: "scheduled" },
    include: { invites: true },
  });
  if (!meeting) return false;
  const updated = await prisma.meeting.update({
    where: { id },
    // A link that was used is a meeting that is over, with its notes and board to look back at.
    data: {
      status: meeting.kind === "instant" && (await wasUsed(id, host.id)) ? "ended" : "cancelled",
      icsSequence: { increment: 1 },
    },
  });
  await closeMeeting(updated);
  if (meeting.kind === "scheduled") {
    const silent = await blockersOf(
      host.id,
      meeting.invites.map((i) => i.email),
    );
    const when = whenOf(meeting);
    await notify([...(await linkAccounts(meeting.invites.map((i) => i.email))).values()], {
      type: "meeting_invite",
      title: `${meeting.title} was cancelled`,
      body: when,
      href: `/m/${meeting.code}`,
      actorId: host.id,
    });
    await queueEmails(
      meeting.invites
        .filter((i) => !silent.has(i.email))
        .map(({ email: to, byName }) => ({
          kind: "meeting_cancelled" as const,
          about: `meeting:${meeting.id}`,
          email: meetingCancelledEmail(to, {
            title: meeting.title,
            host: host.name,
            when,
            ics: buildIcs(icsFor(updated, host, [to], byName), "CANCEL"),
          }),
        })),
    );
  }
  return true;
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
  meeting: Meeting,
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
    select: { meetingId: true },
    orderBy: { createdAt: "desc" },
    take: 500,
  });
  const rows = await prisma.meeting.findMany({
    where: {
      AND: [open, { OR: [{ hostId: user.id }, { id: { in: invited.map((i) => i.meetingId) } }] }],
    },
    include: { host: { select: { name: true } } },
    take: 500,
    orderBy: [{ recurrence: "asc" }, { startsAt: "asc" }],
  });
  const counts = await prisma.meetingInvite.groupBy({
    by: ["meetingId"],
    where: { meetingId: { in: rows.map((m) => m.id) } },
    _count: true,
  });
  const invites = new Map(counts.map((c) => [c.meetingId, c._count]));
  const out: UpcomingMeeting[] = [];
  for (const m of rows) {
    let start: Date | null;
    if (m.kind === "instant") {
      start =
        m.hostId === user.id && now.getTime() - m.createdAt.getTime() < 8 * 3_600_000
          ? m.createdAt
          : null;
    } else {
      start = m.startsAt
        ? currentOrNextStart(m.startsAt, m.durationMin, m.recurrence as Recurrence, m.timeZone, now)
        : null;
    }
    if (!start) continue;
    out.push({
      id: m.id,
      code: m.code,
      title: m.title,
      kind: m.kind,
      start,
      durationMin: m.durationMin,
      recurrence: m.recurrence as Recurrence,
      isHost: m.hostId === user.id,
      hostId: m.hostId,
      hostName: m.host.name,
      inviteCount: invites.get(m.id) ?? 0,
      breakoutCount: m.breakoutCount,
    });
  }
  return out.sort((a, b) => a.start.getTime() - b.start.getTime());
}

export interface PastMeeting {
  id: string;
  title: string;
  at: Date;
  isHost: boolean;
  hostName: string;
  boardId: string | null;
}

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
    updatedAt: true,
    host: { select: { name: true } },
    board: { select: { id: true, ownerId: true, editedAt: true } },
  } as const;
  const [been, planned] = await Promise.all([
    prisma.meetingAttendee.findMany({
      where: {
        userId: user.id,
        state: { in: ["admitted", "ended"] },
        meeting: { kind: { not: "call" }, status: { not: "cancelled" } },
      },
      orderBy: { updatedAt: "desc" },
      take: 50,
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
      take: 50,
      select,
    }),
  ]);
  type Row = (typeof planned)[number];
  const out = new Map<string, PastMeeting>();
  const add = (m: Row, at: Date) => {
    if (out.has(m.id)) return;
    out.set(m.id, {
      id: m.id,
      title: m.title,
      at,
      isHost: m.hostId === user.id,
      hostName: m.host.name,
      boardId: m.board?.editedAt && m.board.ownerId === user.id ? m.board.id : null,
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
  return [...out.values()].sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, 50);
}
