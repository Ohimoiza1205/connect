import "server-only";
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

export async function createInstantMeeting(host: { id: string; name: string }): Promise<Meeting> {
  return withUniqueCode((code) =>
    db().meeting.create({
      data: {
        id: randomUUID(),
        code,
        hostId: host.id,
        title: `${host.name}'s meeting`,
        kind: "instant",
        durationMin: 60,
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
  invitees: string[];
}

export type Host = { id: string; name: string; email: string };

function icsFor(m: Meeting, host: Host, attendees: string[]) {
  return {
    id: m.id,
    title: m.title,
    startsAt: m.startsAt ?? m.createdAt,
    durationMin: m.durationMin,
    timeZone: m.timeZone,
    recurrence: m.recurrence as Recurrence,
    sequence: m.icsSequence,
    link: meetingLink(m.code),
    organizer: { name: host.name, email: host.email },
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
  const invitees = [...new Set(input.invitees.map(normaliseEmail))]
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
  if (existingId) {
    const current = await prisma.meeting.findFirst({
      where: { id: existingId, hostId: host.id, status: "scheduled", kind: "scheduled" },
      include: { invites: true },
    });
    if (!current) throw new Error("not_found");
    before = current.invites.map((i) => i.email);
    removed = before.filter((e) => !invitees.includes(e));
    meeting = await prisma.meeting.update({
      where: { id: existingId },
      data: { ...data, icsSequence: { increment: 1 } },
    });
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
      },
      update: { userId: accounts.get(email) ?? null },
    });
  }

  // People who blocked the host hear nothing from them, by email either. The host is not told.
  const blockers = await prisma.userBlock.findMany({
    where: { blockedId: host.id, blockerId: { in: [...accounts.values()] } },
    select: { blockerId: true },
  });
  const silent = new Set(blockers.map((b) => b.blockerId));
  const reachable = (email: string) => !silent.has(accounts.get(email) ?? "");

  const when = whenOf(meeting);
  const invite = buildIcs(icsFor(meeting, host, invitees), "REQUEST");
  await queueEmails(
    invitees.filter(reachable).map((to) => ({
      kind: "meeting_invite" as const,
      about: `meeting:${meeting.id}`,
      email: meetingInviteEmail(to, {
        title: meeting.title,
        host: host.name,
        when,
        link: meetingLink(meeting.code),
        code: meeting.code,
        ics: invite,
      }),
    })),
  );
  // In-app notice for people with accounts who were newly invited (they also get the email).
  const added = invitees.filter((e) => !before.includes(e));
  const addedIds = added.map((e) => accounts.get(e)).filter((x): x is string => Boolean(x));
  await notify(addedIds, {
    type: "meeting_invite",
    title: `${host.name} invited you to ${meeting.title}`,
    body: when,
    href: `/m/${meeting.code}`,
    actorId: host.id,
  });
  if (removed.length > 0) {
    const cancel = buildIcs(icsFor(meeting, host, removed), "CANCEL");
    await queueEmails(
      removed.map((to) => ({
        kind: "meeting_cancelled" as const,
        about: `meeting:${meeting.id}`,
        email: meetingCancelledEmail(to, {
          title: meeting.title,
          host: host.name,
          when,
          ics: cancel,
        }),
      })),
    );
  }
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
    data: { status: "cancelled", icsSequence: { increment: 1 } },
  });
  await closeMeeting(updated);
  if (meeting.kind === "scheduled") {
    const emails = meeting.invites.map((i) => i.email);
    const when = whenOf(meeting);
    const ics = buildIcs(icsFor(updated, host, emails), "CANCEL");
    await queueEmails(
      emails.map((to) => ({
        kind: "meeting_cancelled" as const,
        about: `meeting:${meeting.id}`,
        email: meetingCancelledEmail(to, { title: meeting.title, host: host.name, when, ics }),
      })),
    );
  }
  return true;
}

/** The .ics file a host or invitee can download. */
export function meetingIcs(meeting: Meeting, host: Host, attendees: string[]): string {
  return buildIcs(
    icsFor(meeting, host, attendees),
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
  hostName: string;
  inviteCount: number;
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
  const rows = await db().meeting.findMany({
    where: {
      status: "scheduled",
      OR: [{ hostId: user.id }, { invites: { some: { OR: [{ userId: user.id }, { email }] } } }],
    },
    include: { host: { select: { name: true } }, _count: { select: { invites: true } } },
    take: 300,
    orderBy: { createdAt: "desc" },
  });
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
      hostName: m.host.name,
      inviteCount: m._count.invites,
    });
  }
  return out.sort((a, b) => a.start.getTime() - b.start.getTime());
}
