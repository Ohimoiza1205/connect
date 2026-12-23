import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { accountsEnv, serverEnv } from "@/lib/env";
import { normaliseEmail } from "../crypto";
import { db } from "../db";
import { notify } from "../notify/service";
import { facesFor } from "./faces";
import { describeDay, describeWhen } from "./format";
import { nextOf, occurrencesOf, type Occurrence } from "./series";
import type { Recurrence } from "./time";

/**
 * "I can't come" (D-067). The only answer there is: silence is not a "no", and there is no "yes"
 * that someone would have to be asked for. Only the host sees it.
 */

type Said = { day: string; aboutAt: Date | null; createdAt: Date };

/** Whether these answers are about this date. One that was moved since has to be asked about again. */
export function isAway(
  said: Said[] | undefined,
  date: { day: string; start: Date } | null | undefined,
): boolean {
  if (!said || !date) return false;
  return said.some(
    (s) => s.day === "" || (s.day === date.day && s.aboutAt?.getTime() === date.start.getTime()),
  );
}

/**
 * What the host may see of the answers, by invitation. Once one of the two blocked the other,
 * nothing new arrives, and what was said before stays: both would tell the host about the block.
 */
export async function saidToHost(
  hostId: string,
  invites: { id: string; userId: string | null; email: string; absences: Said[] }[],
): Promise<Map<string, Said[]>> {
  const some = invites.filter((i) => i.absences.length > 0);
  if (some.length === 0) return new Map();
  const them = {
    OR: [
      { id: { in: some.flatMap((i) => i.userId ?? []) } },
      { email: { in: some.map((i) => i.email) } },
    ],
  };
  const who = { select: { id: true, email: true } } as const;
  const blocks = await db().userBlock.findMany({
    where: {
      OR: [
        { blockerId: hostId, blocked: them },
        { blockedId: hostId, blocker: them },
      ],
    },
    select: { createdAt: true, blocker: who, blocked: who },
  });
  return new Map(
    some.map((i) => {
      const since = blocks
        .filter((b) =>
          [b.blocker, b.blocked].some(
            (u) => u.id === i.userId || normaliseEmail(u.email) === i.email,
          ),
        )
        .map((b) => b.createdAt.getTime());
      const until = Math.min(...since, Infinity);
      return [i.id, i.absences.filter((a) => a.createdAt.getTime() < until)];
    }),
  );
}

const sign = (inviteId: string) =>
  createHmac("sha256", `cant-come:${accountsEnv().BETTER_AUTH_SECRET}`)
    .update(inviteId)
    .digest("base64url")
    .slice(0, 32);

/**
 * The address in an invitation email, for people with and without an account. It can do nothing
 * but answer, and it ends with the invitation.
 */
export function cantComeLink(inviteId: string, day?: string): string {
  const url = new URL(`/invitation/${inviteId}`, serverEnv().APP_URL);
  url.searchParams.set("s", sign(inviteId));
  if (day) url.searchParams.set("d", day);
  return url.toString();
}

const invitation = {
  include: {
    absences: true,
    meeting: {
      include: { changes: true, host: { select: { name: true, timeZone: true, status: true } } },
    },
  },
} as const;

const load = (id: string) => db().meetingInvite.findUnique({ where: { id }, ...invitation });
export type Invitation = NonNullable<Awaited<ReturnType<typeof load>>>;

/** The invitation a signed address stands for, while its meeting is still to come. */
export async function invitationByLink(id: string, s: string): Promise<Invitation | null> {
  const want = Buffer.from(sign(id));
  const got = Buffer.from(s);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  const found = await load(id);
  return found && stillOn(found) && found.meeting.host.status === "active" ? found : null;
}

/** The invitation of someone who is signed in. */
export async function invitationOf(
  meetingId: string,
  me: { id: string; email: string },
): Promise<Invitation | null> {
  const found = await db().meetingInvite.findFirst({
    where: { meetingId, OR: [{ userId: me.id }, { email: normaliseEmail(me.email) }] },
    ...invitation,
  });
  return found && stillOn(found) ? found : null;
}

const stillOn = (i: Invitation) =>
  i.meeting.status === "scheduled" && i.meeting.kind === "scheduled" && nextOf(i.meeting) !== null;

const AHEAD_MS = 90 * 24 * 3_600_000;

/** The next dates someone can answer for. */
export function datesToAnswer(m: Invitation["meeting"], now = new Date()): Occurrence[] {
  const next = nextOf(m, now);
  const list = occurrencesOf(m, now, new Date(now.getTime() + AHEAD_MS), 8);
  return list.length > 0 || !next ? list : [next];
}

/** Say it, or take it back. `day` is empty for every date, or for a meeting that is held once. */
export async function answer(
  i: Invitation,
  day: string,
  /** The start they were shown: another one by now has to be shown first. */
  about: number,
  cannot: boolean,
): Promise<"ok" | "changed"> {
  const m = i.meeting;
  const once = m.recurrence === "none";
  const every = once || day === "";
  const date = every ? nextOf(m) : datesToAnswer(m).find((o) => o.day === day);
  if (!date) return "changed";
  if (cannot && (once || !every) && date.start.getTime() !== about) return "changed";
  const prisma = db();
  const key = every ? "" : day;
  const aboutAt = every && !once ? null : date.start;
  // Whether the host would get to see one more. If not, what they see stays as it is: an answer
  // that vanishes would tell them about the block.
  const after = { day: "new", aboutAt: null, createdAt: new Date() };
  const heard =
    ((await saidToHost(m.hostId, [{ ...i, absences: [after] }])).get(i.id) ?? []).length > 0;
  let fresh = false;
  if (cannot) {
    fresh = await prisma.$transaction(async (tx) => {
      // One at a time for each invitation: pressing twice is one answer. Gone if it was taken back.
      const [row] = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM meeting_invite WHERE id = ${i.id} FOR UPDATE`;
      if (!row) return false;
      const said = await tx.meetingAbsence.findFirst({ where: { inviteId: i.id, day: key } });
      if (said && said.aboutAt?.getTime() === aboutAt?.getTime()) return false;
      // Every date holds the single ones as well.
      await tx.meetingAbsence.deleteMany({
        where: { inviteId: i.id, ...(every && heard ? {} : { day: key }) },
      });
      await tx.meetingAbsence.create({ data: { inviteId: i.id, day: key, aboutAt } });
      return true;
    });
  } else await prisma.meetingAbsence.deleteMany({ where: { inviteId: i.id, day: key } });

  // One quiet line for the host, under the name they know this person by.
  const faces = await facesFor({ id: m.hostId }, [{ id: m.id, hostId: m.hostId, hostName: "" }]);
  const title = `${faces.get(m.id)!.names.get(i.id) ?? i.email} can't come to ${m.title}`;
  // The invitation is in the address, so this news is found again after the meeting got a new name.
  const href = `/meetings/${m.id}#${i.id}`;
  if (!cannot) {
    await prisma.notification.deleteMany({
      where: {
        userId: m.hostId,
        type: "meeting_invite",
        href,
        readAt: null,
        // They may have said the same about another date, which still stands.
        aboutAt,
      },
    });
    return "ok";
  }
  if (fresh && heard) {
    await notify(
      [m.hostId],
      {
        type: "meeting_invite",
        title,
        ...(every && !once
          ? { body: "On any date." }
          : { when: { start: date.start, durationMin: date.durationMin } }),
        href,
      },
      { noEmail: true },
    );
  }
  return "ok";
}

export type AnswerView = {
  host: string;
  when: string;
  /** Held once: there is nothing to choose. */
  once: boolean;
  /** What can still be said. */
  dates: { value: string; text: string }[];
  asked: string | null;
  said: { value: string; text: string }[];
};

/** The question and what was already said, in words. Times are on the host's clock, as invited. */
export function answerView(i: Invitation, asked = "", timeZone = i.meeting.timeZone): AnswerView {
  const m = i.meeting;
  const once = m.recurrence === "none";
  const dates = datesToAnswer(m);
  const next = nextOf(m)!;
  const value = (day: string, start: Date) => `${day} ${start.getTime()}`;
  const always = i.absences.some((a) => a.day === "");
  const open = always ? [] : dates.filter((o) => !isAway(i.absences, o));
  return {
    host: m.host.name,
    when: describeWhen(
      next.start,
      next.durationMin,
      timeZone,
      next.moved ? "none" : (m.recurrence as Recurrence),
      new Date(),
    ),
    once,
    dates: once
      ? open.map((o) => ({ value: value("", o.start), text: "" }))
      : always
        ? []
        : [
            ...open.map((o) => ({
              value: value(o.day, o.start),
              text: describeDay(o.start, timeZone),
            })),
            { value: value("", next.start), text: "Every date" },
          ],
    asked: (() => {
      const o = open.find((x) => x.day === asked);
      return o && !once ? value(o.day, o.start) : null;
    })(),
    said: always
      ? [{ value: value("", next.start), text: once ? "" : "on any date" }]
      : dates
          .filter((o) => isAway(i.absences, o))
          .map((o) => ({
            value: value(o.day, o.start),
            text: `on ${describeDay(o.start, timeZone)}`,
          })),
  };
}
