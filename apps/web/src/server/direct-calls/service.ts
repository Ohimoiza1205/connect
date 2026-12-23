import "server-only";
import { randomUUID } from "node:crypto";
import { endMeeting } from "../calls/attendees";
import { db } from "../db";
import { withUniqueCode } from "../meetings/service";
import { contactDecision } from "../messages/service";
import { notify } from "../notify/service";

/** How long a call rings before it counts as missed (MEET-09). */
export const RING_SECONDS = 60;

/**
 * Rings someone: opens a private meeting for the two people (the callee is invited, so they
 * skip the lobby; guests cannot join) and records a ringing call.
 */
export async function startDirectCall(caller: { id: string; name: string }, calleeId: string) {
  const decision = await contactDecision(caller.id, calleeId);
  if (!decision.ok) return decision;
  const prisma = db();
  const callee = await prisma.user.findUnique({
    where: { id: calleeId },
    select: { id: true, name: true, email: true },
  });
  if (!callee) return { ok: false as const, reason: "This person cannot be reached." };
  // A new call replaces any call this person is still ringing.
  await prisma.directCall.updateMany({
    where: { callerId: caller.id, state: "ringing" },
    data: { state: "cancelled" },
  });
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
  return { ok: true as const, call, code: meeting.code };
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
}

const tellMissed = (c: { calleeId: string; callerId: string; caller: { name: string } }) =>
  notify([c.calleeId], {
    type: "missed_call",
    title: `Missed call from ${c.caller.name}`,
    href: "/messages",
    actorId: c.callerId,
  });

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
  if (meeting.status !== "ended") await endMeeting(meeting);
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
export async function answerCall(callId: string, userId: string, accept: boolean) {
  const prisma = db();
  const call = await prisma.directCall.findFirst({
    where: { id: callId, calleeId: userId, state: "ringing" },
  });
  if (!call) return null;
  await prisma.directCall.update({
    where: { id: call.id },
    data: { state: accept ? "accepted" : "declined", answeredAt: new Date() },
  });
  const meeting = await prisma.meeting.findUnique({
    where: { id: call.meetingId },
    select: { code: true },
  });
  return { accepted: accept, code: meeting?.code ?? null };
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
