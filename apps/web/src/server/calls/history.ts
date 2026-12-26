import "server-only";
import { randomUUID } from "node:crypto";
import { TrackSource, type ParticipantInfo } from "livekit-server-sdk";
import type { Prisma } from "@/generated/prisma/client";
import { browserOf } from "@/lib/problem";
import { db } from "../db";
import { dateOfCall } from "../meetings/series";
import { roomService } from "./media";
import { BACK_WITHIN_MS, deviceOf, goneAt, SURE_GONE_MS, totalsOf } from "./history-rules";
import { allRooms, meetingIdOfRoom } from "./rules";
import { SESSION_GAP_MS } from "./session";

/**
 * The history of calls (D-100): when each began and ended, how many were there and how the
 * connection was. Who is in a call comes from the video server itself, asked when someone connects
 * or leaves and once a minute in between. Never a title, a name or anything that was said.
 */

export type Ending = "host" | "hangup" | "staff" | "left";

type Roster = {
  people: { id: string; role: string; joinedAt: Date }[];
  cameras: number;
  mics: number;
  screens: number;
  rooms: number;
  board: boolean;
};

const MINUTE = 60_000;

/** Null when the video server does not answer: then nothing is known, and nothing is written. */
async function rosterOf(rooms: string[]): Promise<Roster | null> {
  const service = roomService();
  if (!service) return null;
  let lists: ParticipantInfo[][];
  let board = false;
  try {
    lists = await Promise.all(
      rooms.map((r) =>
        service.listParticipants(r).catch((error: { code?: string; status?: number }) => {
          if (error.code === "not_found" || error.status === 404) return [];
          throw error;
        }),
      ),
    );
    if (lists.some((l) => l.length > 0)) {
      const main = await service.listRooms([meetingIdOfRoom(rooms[0]!)]);
      board = /"board":true/.test(main[0]?.metadata ?? "");
    }
  } catch {
    return null;
  }
  const people = lists.flat();
  const sending = (source: TrackSource) =>
    people.filter((p) => p.tracks.some((t) => t.source === source && !t.muted)).length;
  return {
    people: people.map((p) => ({
      id: p.identity,
      role: p.attributes.role || "participant",
      joinedAt: new Date(Number(p.joinedAt) * 1000),
    })),
    cameras: sending(TrackSource.CAMERA),
    mics: sending(TrackSource.MICROPHONE),
    screens: sending(TrackSource.SCREEN_SHARE),
    rooms: lists.filter((l) => l.length > 0).length,
    board,
  };
}

/** One at a time for each meeting: two people arriving together must not start two calls. */
const lock = (tx: Prisma.TransactionClient, meetingId: string) =>
  tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`call:${meetingId}`}, 0))`;

/** The call this meeting is in, or was in a moment ago. */
const currentCall = (tx: Prisma.TransactionClient, meetingId: string, now: Date) =>
  tx.callRecord.findFirst({
    where: {
      meetingId,
      closed: false,
      OR: [{ endedAt: null }, { endedAt: { gte: new Date(now.getTime() - SESSION_GAP_MS) } }],
    },
    orderBy: { startedAt: "desc" },
  });

async function begin(
  tx: Prisma.TransactionClient,
  meetingId: string,
  roster: Roster,
  now: Date,
): Promise<{ id: string; startedAt: Date } | null> {
  const last = await tx.callRecord.findFirst({
    where: { meetingId },
    orderBy: { startedAt: "desc" },
    select: { closed: true, endedAt: true },
  });
  // Ended for everyone a moment ago, and the video server is still emptying the room. It gives
  // whole seconds, so someone who comes back in the same second counts as new.
  const over = last?.closed ? (last.endedAt?.getTime() ?? 0) - 1000 : 0;
  roster.people = roster.people.filter((p) => p.joinedAt.getTime() > over);
  if (roster.people.length === 0) return null;
  const m = await tx.meeting.findUnique({
    where: { id: meetingId },
    select: {
      kind: true,
      hostId: true,
      code: true,
      startsAt: true,
      durationMin: true,
      recurrence: true,
      timeZone: true,
      changes: { select: { day: true, startsAt: true, durationMin: true } },
    },
  });
  // A practice call is for one person alone and is in no list and no count (D-095).
  if (!m || m.kind === "practice") return null;
  const date = m.kind === "scheduled" ? dateOfCall(m, now) : null;
  const startedAt = new Date(Math.min(...roster.people.map((p) => p.joinedAt.getTime())));
  // Used at another time than planned, days early for example, it has no plan to be compared with.
  const near = date && Math.abs(date.start.getTime() - startedAt.getTime()) < 2 * 3_600_000;
  return tx.callRecord.create({
    data: {
      id: randomUUID(),
      meetingId,
      kind: m.kind,
      hostId: m.hostId,
      codeEnd: m.code.slice(-3),
      repeats: m.recurrence !== "none",
      plannedAt: near ? date.start : null,
      plannedMin: near ? date.durationMin : null,
      startedAt,
    },
    select: { id: true, startedAt: true },
  });
}

/** Add up a call again from what is known about it. */
async function sumUp(tx: Prisma.TransactionClient, callId: string, now: Date, ending?: Ending) {
  const stays = await tx.callStay.findMany({ where: { callId } });
  const [minutes] = await tx.$queryRaw<
    {
      seen: number;
      people: number;
      cameras: number;
      board: number;
      screen: number;
      rec: number;
      rooms: number;
    }[]
  >`
    SELECT count(*)::int AS seen, coalesce(sum(people), 0)::int AS people,
      coalesce(sum(cameras), 0)::int AS cameras,
      count(*) FILTER (WHERE board)::int AS board,
      count(*) FILTER (WHERE screens > 0)::int AS screen,
      count(*) FILTER (WHERE recording)::int AS rec,
      count(*) FILTER (WHERE rooms > 1)::int AS rooms
    FROM call_pulse WHERE "callId" = ${callId}`;
  const open = stays.some((s) => !s.leftAt);
  const last = Math.max(...stays.map((s) => s.leftAt?.getTime() ?? 0));
  await tx.callRecord.update({
    where: { id: callId },
    data: {
      ...totalsOf(stays, now),
      startedAt: new Date(Math.min(...stays.map((s) => s.joinedAt.getTime()))),
      endedAt: open ? null : new Date(last),
      ending: open ? null : (ending ?? "left"),
      seenMin: minutes!.seen,
      peopleMin: minutes!.people,
      cameraMin: minutes!.cameras,
      boardMin: minutes!.board,
      screenMin: minutes!.screen,
      recordMin: minutes!.rec,
      roomsMin: minutes!.rooms,
    },
  });
}

/** Bring what is written about a meeting's call in line with who is in it. */
async function apply(meetingId: string, roster: Roster, now: Date, left?: string) {
  await db().$transaction(async (tx) => {
    await lock(tx, meetingId);
    let call: { id: string; startedAt: Date } | null = await currentCall(tx, meetingId, now);
    if (left) roster.people = roster.people.filter((p) => p.id !== left);
    if (!call && roster.people.length > 0) call = await begin(tx, meetingId, roster, now);
    if (!call) return;
    const callId = call.id;
    const stays = await tx.callStay.findMany({
      where: { callId },
      orderBy: { joinedAt: "desc" },
    });
    const here = new Set(roster.people.map((p) => p.id));
    const places = new Map(
      (
        await tx.meetingAttendee.findMany({
          where: { meetingId, id: { in: [...here] } },
          select: { id: true, userId: true },
        })
      ).map((a) => [a.id, a.userId]),
    );
    for (const p of roster.people) {
      // Nobody Connect let in. The check of live rooms puts them out.
      if (!places.has(p.id)) continue;
      const mine = stays.find((s) => s.placeId === p.id);
      if (mine && (!mine.leftAt || now.getTime() - mine.leftAt.getTime() < BACK_WITHIN_MS)) {
        await tx.callStay.update({
          where: { id: mine.id },
          data: { seenAt: now, leftAt: null, role: p.role },
        });
      } else {
        const joinedAt =
          mine?.leftAt && p.joinedAt < mine.leftAt
            ? mine.leftAt
            : p.joinedAt < now
              ? p.joinedAt
              : now;
        await tx.callStay.create({
          data: {
            id: randomUUID(),
            callId,
            placeId: p.id,
            userId: places.get(p.id),
            role: p.role,
            joinedAt,
            seenAt: now,
          },
        });
      }
    }
    for (const s of stays) {
      if (s.leftAt || here.has(s.placeId)) continue;
      const said = s.placeId === left;
      if (!said && now.getTime() - s.seenAt.getTime() < SURE_GONE_MS) continue;
      await tx.callStay.update({
        where: { id: s.id },
        data: { leftAt: said ? now : goneAt(s.seenAt, now) },
      });
    }
    if (here.size > 0) {
      const at = new Date(Math.floor(now.getTime() / MINUTE) * MINUTE);
      const meeting = await tx.meeting.findUnique({
        where: { id: meetingId },
        select: { recordingSince: true },
      });
      const seen = {
        people: here.size,
        cameras: roster.cameras,
        mics: roster.mics,
        screens: roster.screens,
        rooms: Math.max(1, roster.rooms),
        board: roster.board,
        recording: Boolean(meeting?.recordingSince),
      };
      await tx.callPulse.upsert({
        where: { callId_at: { callId, at } },
        create: { callId, at, ...seen },
        update: seen,
      });
    }
    if (stays.length > 0 || (await tx.callStay.count({ where: { callId } })) > 0) {
      await sumUp(tx, callId, now);
    } else {
      await tx.callRecord.delete({ where: { id: callId } });
    }
  });
}

/** Look at one meeting now: someone connected, or left. */
export async function noteCall(meetingId: string, left?: string, now = new Date()) {
  const meeting = await db().meeting.findUnique({
    where: { id: meetingId },
    select: { breakoutCount: true, kind: true },
  });
  if (!meeting || meeting.kind === "practice") return;
  const roster = await rosterOf(allRooms(meetingId, meeting.breakoutCount));
  if (roster) await apply(meetingId, roster, now, left);
}

/** The call was ended for everyone. Called before the rooms are closed. */
export async function endCallRecord(meetingId: string, ending: Ending, now = new Date()) {
  await db().$transaction(async (tx) => {
    await lock(tx, meetingId);
    const call = await currentCall(tx, meetingId, now);
    if (!call) return;
    const { count } = await tx.callStay.updateMany({
      where: { callId: call.id, leftAt: null },
      data: { leftAt: now },
    });
    await tx.callRecord.update({ where: { id: call.id }, data: { closed: true } });
    // Everyone had gone already: then that is how it ended.
    if (count > 0) await sumUp(tx, call.id, now, ending);
  });
}

/** Every call, once a minute from the jobs tick. */
export async function watchCalls(now = new Date()) {
  const service = roomService();
  if (!service) return { calls: 0 };
  const rooms = (await service.listRooms()).filter((r) => /^[0-9a-f-]{36}(-b\d+)?$/.test(r.name));
  const live = Map.groupBy(
    rooms.map((r) => r.name),
    meetingIdOfRoom,
  );
  // And those that were going on a minute ago and have no room any more.
  const open = await db().callRecord.findMany({
    where: { endedAt: null },
    select: { meetingId: true },
  });
  for (const { meetingId } of open) if (!live.has(meetingId)) live.set(meetingId, [meetingId]);
  const list = [...live];
  let failed = 0;
  for (let i = 0; i < list.length; i += 10) {
    const done = await Promise.allSettled(
      list.slice(i, i + 10).map(async ([id, names]) => {
        const roster = await rosterOf(names);
        if (!roster) throw new Error("no answer");
        await apply(id, roster, now);
      }),
    );
    failed += done.filter((d) => d.status === "rejected").length;
  }
  if (failed > 0) throw new Error(`${failed} of ${list.length} calls could not be written down`);
  return { calls: rooms.length };
}

/** What someone's own browser says about their connection since it last said something. */
export type ConnectionNews = { joinMs?: number; lost: number; weakSec: number; left: boolean };

export async function connectionNews(
  meetingId: string,
  placeId: string,
  news: ConnectionNews,
  userAgent: string | null,
  now = new Date(),
) {
  await noteCall(meetingId, news.left ? placeId : undefined, now);
  const stay = await db().callStay.findFirst({
    where: {
      placeId,
      call: { meetingId },
      OR: [{ leftAt: null }, { leftAt: { gte: new Date(now.getTime() - BACK_WITHIN_MS) } }],
    },
    orderBy: { joinedAt: "desc" },
    select: { id: true, callId: true, joinMs: true },
  });
  if (!stay) return;
  const bad = news.lost > 0 || news.weakSec > 0;
  await db().$transaction(async (tx) => {
    await lock(tx, meetingId);
    await tx.callStay.update({
      where: { id: stay.id },
      data: {
        device: deviceOf(userAgent),
        browser: browserOf(userAgent),
        // The first way in counts, not coming back from a breakout room.
        joinMs: stay.joinMs ?? news.joinMs,
        lost: { increment: news.lost },
        weakSec: { increment: news.weakSec },
      },
    });
    if (bad) {
      await tx.callPulse.updateMany({
        where: { callId: stay.callId, at: new Date(Math.floor(now.getTime() / MINUTE) * MINUTE) },
        data: { weak: { increment: 1 } },
      });
    }
    const call = await tx.callRecord.findUnique({
      where: { id: stay.callId },
      select: { ending: true },
    });
    await sumUp(tx, stay.callId, now, (call?.ending as Ending | null) ?? undefined);
  });
}
