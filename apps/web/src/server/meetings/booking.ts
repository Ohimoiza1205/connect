import "server-only";
import { randomUUID } from "node:crypto";
import { freeTimes, readHours, type BookingRules } from "@/lib/booking";
import type { BookingPage } from "@/generated/prisma/client";
import { busyTimes } from "../calendar/service";
import { db } from "../db";
import { contactDecision } from "../messages/service";
import { notify } from "../notify/service";
import { isMeetingCode } from "./code";
import { saveScheduledMeeting, withUniqueCode } from "./service";
import { utcToZoned, zonedToUtc } from "./time";

/** Booking pages (D-083): an adult says when they are free, and others pick a time. */

/** Coming meetings one person can hold with the same host, so nobody takes the whole week. */
const AT_ONCE = 3;

type Person = { id: string; name: string; email: string };

export type PageInput = BookingRules & { title: string; open: boolean };

export const bookingPageOf = (userId: string) => db().bookingPage.findUnique({ where: { userId } });

export async function saveBookingPage(userId: string, input: PageInput) {
  if (await bookingPageOf(userId)) {
    await db().bookingPage.update({ where: { userId }, data: input });
    return;
  }
  await withUniqueCode((code) =>
    db().bookingPage.create({ data: { id: randomUUID(), code, userId, ...input } }),
  );
}

/** A new link. The old one stops working at once. */
export async function renewBookingLink(userId: string) {
  await withUniqueCode((code) =>
    db().bookingPage.updateMany({ where: { userId }, data: { code } }),
  );
}

/**
 * A page this person may book on, or null. Closed, unknown, blocked and out of reach all look the
 * same, so the link never tells on its owner (D-063).
 */
export async function bookablePage(code: string, meId: string) {
  if (!isMeetingCode(code)) return null;
  const page = await db().bookingPage.findUnique({
    where: { code },
    include: { user: { select: { id: true, name: true, email: true, isMinor: true } } },
  });
  if (!page?.open || page.user.isMinor) return null;
  if (page.userId !== meId && !(await contactDecision(meId, page.userId)).ok) return null;
  return page;
}

export async function timesOf(
  page: BookingPage & { user: { id: string; email: string } },
  now = new Date(),
): Promise<Date[]> {
  const until = new Date(now.getTime() + (page.daysAhead + 2) * 86_400_000);
  return freeTimes(
    { ...page, hours: readHours(page.hours) },
    await busyTimes(page.user, now, until),
    now,
    { toUtc: zonedToUtc, dateIn: (d, z) => utcToZoned(d, z).date },
  );
}

export type Booked = { meetingId: string } | { refused: "gone" | "taken" | "enough" | "busy" };

/**
 * One booking at a time for each host, so that two people who press at once do not get the same
 * time. Nobody waits inside a transaction: the ones waiting would hold every connection to the
 * database, and the one whose turn it is could not finish.
 */
async function inTurn<T>(hostId: string, work: () => Promise<T>): Promise<T | null> {
  for (let i = 0; i < 50; i++) {
    const r = await db().$transaction(
      async (tx) => {
        const [row] = await tx.$queryRaw<{ mine: boolean }[]>`
          SELECT pg_try_advisory_xact_lock(hashtextextended(${`booking:${hostId}`}, 0)) AS mine`;
        return row?.mine ? { done: await work() } : null;
      },
      { timeout: 20_000, maxWait: 10_000 },
    );
    if (r) return r.done;
    await new Promise((go) => setTimeout(go, 100 + Math.random() * 100));
  }
  return null;
}

/** Books one of the free times: a normal meeting of the host's, with this person invited. */
export async function book(code: string, me: Person, start: Date, about: string): Promise<Booked> {
  const page = await bookablePage(code, me.id);
  if (!page || page.userId === me.id) return { refused: "gone" };
  const host = page.user;
  let fresh = false;
  const made = await inTurn(host.id, async (): Promise<Booked> => {
    const mine = await db().meeting.findMany({
      where: {
        hostId: host.id,
        bookedById: me.id,
        status: "scheduled",
        startsAt: { gt: new Date() },
        // One they said they cannot come to is given back.
        invites: { some: { userId: me.id, absences: { none: {} } } },
      },
      select: { id: true, startsAt: true },
    });
    // Pressed twice, or sent again without an answer: it is already theirs.
    const same = mine.find((m) => m.startsAt!.getTime() === start.getTime());
    if (same) return { meetingId: same.id };
    if (mine.length >= AT_ONCE) return { refused: "enough" };
    const free = await timesOf(page);
    if (!free.some((t) => t.getTime() === start.getTime())) return { refused: "taken" };
    const { meeting } = await saveScheduledMeeting(host, {
      title: `${page.title}: ${me.name}`,
      startsAt: start,
      durationMin: page.durationMin,
      timeZone: page.timeZone,
      recurrence: "none",
      lobby: "uninvited",
      allowGuests: false,
      screenShare: "everyone",
      invitees: [],
      // The two may not know each other's address, so neither is shown.
      people: [{ id: me.id, email: me.email }],
    });
    await db().meeting.update({ where: { id: meeting.id }, data: { bookedById: me.id } });
    if (about) {
      const day = utcToZoned(start, page.timeZone).date;
      await db().meetingDay.create({
        data: { id: randomUUID(), meetingId: meeting.id, day, plan: about },
      });
    }
    fresh = true;
    return { meetingId: meeting.id };
  });
  if (!made) return { refused: "busy" };
  if (fresh && "meetingId" in made)
    await notify([host.id], {
      type: "meeting_invite",
      title: `${me.name} booked a time with you`,
      when: { start, durationMin: page.durationMin, recurrence: "none" },
      href: `/meetings/${made.meetingId}`,
      actorId: me.id,
    });
  return made;
}
