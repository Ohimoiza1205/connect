import "server-only";
import { SESSION_GAP_MS } from "../calls/session";
import { randomUUID } from "node:crypto";
import type { DirectCall } from "@/generated/prisma/client";
import { endMeeting } from "../calls/attendees";
import { db } from "../db";
import { withUniqueCode } from "../meetings/service";
import { contactDecision, openConversation, sendMessage } from "../messages/service";
import { notify } from "../notify/service";
import { alertCall, alertOver } from "../push/service";

/** How long a call rings before it counts as missed (MEET-09). */
export const RING_SECONDS = 60;

/**
 * Rings someone: opens a private meeting for the two people (the callee is invited, so they
 * skip the lobby; guests cannot join) and records a ringing call.
 */
export async function startDirectCall(
  caller: { id: string; name: string },
  calleeId: string,
  sessionId?: string,
) {
  const decision = await contactDecision(caller.id, calleeId);
  if (!decision.ok) return decision;
  const prisma = db();
  const callee = await prisma.user.findUnique({
    where: { id: calleeId },
    select: { id: true, name: true, email: true },
  });
  if (!callee) return { ok: false as const, reason: "This person cannot be reached." };
  // They are ringing this person at the same moment: pick up instead of ringing back.
  const theirs = await ringingFrom(calleeId, caller.id);
  if (theirs) return pickUp(theirs, sessionId);
  // A new call replaces any call this person is still ringing. Someone else who was called
  // missed that call; the same person is about to be called again.
  const before = await prisma.directCall.updateManyAndReturn({
    where: { callerId: caller.id, calleeId, state: "ringing" },
    data: { state: "cancelled" },
    select: { id: true },
  });
  for (const b of before) alertOver(b.id);
  const others = await prisma.directCall.updateManyAndReturn({
    where: { callerId: caller.id, state: "ringing" },
    data: { state: "missed" },
    select: { id: true, calleeId: true, callerId: true },
  });
  for (const o of others) await tellMissed({ ...o, caller });
  const meeting = await withUniqueCode((code) =>
    prisma.meeting.create({
      data: {
        id: randomUUID(),
        code,
        hostId: caller.id,
        title: `Call: ${caller.name} and ${callee.name}`,
        kind: "call",
        durationMin: 60,
        allowGuests: false,
        invites: { create: { id: randomUUID(), email: callee.email, userId: callee.id } },
      },
    }),
  );
  const call = await prisma.directCall.create({
    data: { id: randomUUID(), callerId: caller.id, calleeId, meetingId: meeting.id },
  });
  // A call has its place in Messages, like everything else between two people.
  const talk = await openConversation(caller.id, calleeId);
  await prisma.conversation.update({
    where: { id: talk.id },
    data: { lastMessageAt: call.createdAt, lastCallAt: call.createdAt },
  });
  // Both pressed Call at once, and neither saw the other above: the older call is the one.
  const crossed = await ringingFrom(calleeId, caller.id);
  if (crossed && older(crossed, call)) {
    await prisma.directCall.updateMany({
      where: { id: call.id, state: "ringing" },
      data: { state: "cancelled" },
    });
    await endMeeting(meeting);
    return pickUp(crossed, sessionId);
  }
  alertCall(call.id, RING_SECONDS);
  return { ok: true as const, call, code: meeting.code };
}

const older = (a: DirectCall, b: DirectCall) =>
  a.createdAt.getTime() - b.createdAt.getTime() < 0 ||
  (a.createdAt.getTime() === b.createdAt.getTime() && a.id < b.id);

const ringingFrom = (callerId: string, calleeId: string) =>
  db().directCall.findFirst({
    where: {
      callerId,
      calleeId,
      state: "ringing",
      createdAt: { gte: new Date(Date.now() - RING_SECONDS * 1000) },
    },
    orderBy: { createdAt: "desc" },
  });

async function pickUp(call: DirectCall, answeredOn?: string) {
  await db().directCall.updateMany({
    where: { id: call.id, state: "ringing" },
    data: { state: "accepted", answeredAt: new Date() },
  });
  alertOver(call.id, { answeredOn });
  const { code } = await db().meeting.findUniqueOrThrow({
    where: { id: call.meetingId },
    select: { code: true },
  });
  return { ok: true as const, call, code };
}

/** Calls that rang too long become missed, and the callee is told (MEET-09). */
export async function expireCalls(now = new Date()) {
  const prisma = db();
  const old = await prisma.directCall.findMany({
    where: { state: "ringing", createdAt: { lt: new Date(now.getTime() - RING_SECONDS * 1000) } },
    include: { caller: { select: { name: true } } },
    take: 500,
  });
  for (const c of old) {
    const r = await prisma.directCall.updateMany({
      where: { id: c.id, state: "ringing" },
      data: { state: "missed" },
    });
    if (r.count > 0) await tellMissed(c);
  }
  // Both closed the page instead of hanging up. The call is over, so its link must not stay a
  // private room for the two (D-063). The once-a-minute check keeps seenLiveAt fresh meanwhile.
  const quiet = new Date(now.getTime() - SESSION_GAP_MS);
  const left = await prisma.meeting.findMany({
    where: {
      kind: "call",
      status: { not: "ended" },
      createdAt: { lt: quiet },
      OR: [{ seenLiveAt: null }, { seenLiveAt: { lt: quiet } }],
    },
    take: 200,
  });
  for (const m of left) await endMeeting(m, "left");
}

async function tellMissed(c: {
  id: string;
  calleeId: string;
  callerId: string;
  caller: { name: string };
}) {
  const talk = await openConversation(c.callerId, c.calleeId);
  await notify([c.calleeId], {
    type: "missed_call",
    title: `Missed call from ${c.caller.name}`,
    href: `/messages/${talk.id}`,
    actorId: c.callerId,
  });
  alertOver(c.id, { talk: talk.id });
}

/** Hanging up ends a call for both people, like on a phone. Before an answer, it stops the ringing. */
export async function hangUp(meetingId: string, userId: string): Promise<boolean> {
  const prisma = db();
  const call = await prisma.directCall.findFirst({
    where: { meetingId, OR: [{ callerId: userId }, { calleeId: userId }] },
    include: { caller: { select: { name: true } } },
  });
  const meeting = call && (await prisma.meeting.findUnique({ where: { id: meetingId } }));
  if (!call || meeting?.kind !== "call") return false;
  const rang = await prisma.directCall.updateMany({
    where: { id: call.id, state: "ringing" },
    data: { state: "missed" },
  });
  if (rang.count > 0) await tellMissed(call);
  if (meeting.status !== "ended") await endMeeting(meeting, "hangup");
  return true;
}

/** The call ringing for this person right now, if any. */
export async function incomingCall(userId: string) {
  // Asked every few seconds by everyone, so it only reads. The caller's page and the worker mark
  // calls that rang too long as missed.
  return db().directCall.findFirst({
    where: {
      calleeId: userId,
      state: "ringing",
      createdAt: { gte: new Date(Date.now() - RING_SECONDS * 1000) },
    },
    orderBy: { createdAt: "desc" },
    include: {
      caller: { select: { name: true } },
    },
  });
}

/** Accept or decline. Returns the meeting code to open when accepted. */
export async function answerCall(
  callId: string,
  userId: string,
  accept: boolean,
  sessionId?: string,
) {
  const prisma = db();
  const call = await prisma.directCall.findFirst({
    where: { id: callId, calleeId: userId },
  });
  if (!call) return null;
  // Pressed again because the answer to the first press got lost.
  const again =
    accept &&
    call.state === "accepted" &&
    call.answeredAt !== null &&
    Date.now() - call.answeredAt.getTime() < 60_000;
  if (again) return { accepted: true, code: await codeOf(call.meetingId) };
  if (call.state !== "ringing") return null;
  // Only while it still rings: the caller may hang up, or another device answer, at this moment.
  const mine = await prisma.directCall.updateMany({
    where: { id: call.id, state: "ringing" },
    data: { state: accept ? "accepted" : "declined", answeredAt: new Date() },
  });
  if (mine.count === 0) return null;
  alertOver(call.id, { answeredOn: sessionId });
  return { accepted: accept, code: await codeOf(call.meetingId) };
}

async function codeOf(meetingId: string) {
  const meeting = await db().meeting.findUnique({
    where: { id: meetingId },
    select: { code: true },
  });
  return meeting?.code ?? null;
}

/** What the caller sees while waiting: ringing, accepted, declined, missed or cancelled. */
export async function callStateForCaller(meetingId: string, callerId: string) {
  await expireCalls();
  return db().directCall.findFirst({
    where: { meetingId, callerId },
    orderBy: { createdAt: "desc" },
    select: { state: true, callee: { select: { name: true } } },
  });
}

/** Words for someone who did not answer. Only the caller, only for that call, within the hour. */
export async function leaveNote(
  meetingId: string,
  caller: { id: string; name: string },
  text: string,
): Promise<boolean> {
  const call = await db().directCall.findFirst({
    where: {
      meetingId,
      callerId: caller.id,
      state: { in: ["missed", "declined"] },
      createdAt: { gte: new Date(Date.now() - 3_600_000) },
    },
    select: { calleeId: true },
  });
  if (!call || !(await contactDecision(caller.id, call.calleeId)).ok) return false;
  const talk = await openConversation(caller.id, call.calleeId);
  return (await sendMessage(talk.id, caller, call.calleeId, { body: text })).ok;
}

export type MissedCall = {
  callerId: string;
  name: string;
  at: Date;
  /** What the caller wrote after it. */
  note: string | null;
  conversationId: string | null;
};

/** Calls from the last three days that nobody answered and that got no reply since. */
export async function missedCalls(userId: string, now = new Date()): Promise<MissedCall[]> {
  return db().$queryRaw<MissedCall[]>`
    SELECT DISTINCT ON (c."callerId")
      c."callerId", u.name, c."createdAt" AS at, n.body AS note, t.id AS "conversationId"
    FROM "direct_call" c
    JOIN "user" u ON u.id = c."callerId" AND u.status = 'active'
    LEFT JOIN LATERAL (
      SELECT m."conversationId" AS id
      FROM "conversation_member" m
      JOIN "conversation_member" o
        ON o."conversationId" = m."conversationId" AND o."userId" = c."callerId"
      WHERE m."userId" = c."calleeId"
      LIMIT 1
    ) t ON true
    LEFT JOIN LATERAL (
      SELECT d.body FROM "direct_message" d
      WHERE d."conversationId" = t.id AND d."authorId" = c."callerId"
        AND d."createdAt" > c."createdAt" AND d."deletedAt" IS NULL AND d."fileId" IS NULL
      ORDER BY d."createdAt" DESC LIMIT 1
    ) n ON true
    WHERE c."calleeId" = ${userId} AND c.state = 'missed'
      AND c."createdAt" >= ${new Date(now.getTime() - 3 * 86_400_000)}
      AND NOT EXISTS (
        SELECT 1 FROM "direct_call" later
        WHERE later."createdAt" > c."createdAt"
          AND ((later."callerId" = c."calleeId" AND later."calleeId" = c."callerId")
            OR (later."callerId" = c."callerId" AND later."calleeId" = c."calleeId"
              AND later.state = 'accepted'))
      )
      AND NOT EXISTS (
        SELECT 1 FROM "direct_message" d
        WHERE d."conversationId" = t.id AND d."authorId" = c."calleeId"
          AND d."createdAt" > c."createdAt"
      )
      AND NOT EXISTS (
        SELECT 1 FROM "user_block" b
        WHERE (b."blockerId" = c."calleeId" AND b."blockedId" = c."callerId")
           OR (b."blockerId" = c."callerId" AND b."blockedId" = c."calleeId")
      )
    ORDER BY c."callerId", c."createdAt" DESC
    LIMIT 5`;
}

export type CallLine = { id: string; at: Date; text: string; missed: boolean };

const CALL_SELECT = { id: true, callerId: true, calleeId: true, state: true, createdAt: true };
type CallRow = Pick<DirectCall, "id" | "callerId" | "calleeId" | "state" | "createdAt">;

/** One call in words, from this person's side. Calls that never became one are left out. */
function callLine(c: CallRow, me: string): CallLine | null {
  const mine = c.callerId === me;
  // It stopped ringing by itself, and nothing has written that down yet.
  const over = c.createdAt.getTime() < Date.now() - RING_SECONDS * 1000;
  const state = c.state === "ringing" && over ? "missed" : c.state;
  const text =
    state === "accepted"
      ? mine
        ? "You called"
        : "Called you"
      : state === "ringing"
        ? "Calling"
        : state === "missed" || state === "declined"
          ? mine
            ? "You called, no answer"
            : state === "missed"
              ? "Missed call"
              : "You declined a call"
          : null;
  if (!text) return null;
  return { id: c.id, at: c.createdAt, text, missed: !mine && state === "missed" };
}

/** The calls between two people since a moment, oldest first. */
export async function callsBetween(
  me: string,
  other: string,
  since = new Date(0),
  until?: Date,
  take = 1000,
): Promise<CallLine[]> {
  if (!other) return [];
  const rows = await db().directCall.findMany({
    where: {
      OR: [
        { callerId: me, calleeId: other },
        { callerId: other, calleeId: me },
      ],
      createdAt: { gte: since, ...(until ? { lt: until } : {}) },
    },
    orderBy: { createdAt: "desc" },
    take,
    select: CALL_SELECT,
  });
  return rows.reverse().flatMap((c) => callLine(c, me) ?? []);
}

/** The newest call with each person, for the list in Messages. */
export async function latestCalls(me: string): Promise<Map<string, CallLine>> {
  // One row for each person, however often one of them calls.
  const rows = await db().$queryRaw<CallRow[]>`
    SELECT DISTINCT ON (other) id, "callerId", "calleeId", state, "createdAt"
    FROM (
      SELECT *, "calleeId" AS other FROM "direct_call" WHERE "callerId" = ${me}
      UNION ALL
      SELECT *, "callerId" AS other FROM "direct_call" WHERE "calleeId" = ${me}
    ) c
    WHERE state <> 'cancelled'
    ORDER BY other, "createdAt" DESC`;
  const latest = new Map<string, CallLine>();
  for (const c of rows) {
    const line = callLine(c, me);
    if (line) latest.set(c.callerId === me ? c.calleeId : c.callerId, line);
  }
  return latest;
}
