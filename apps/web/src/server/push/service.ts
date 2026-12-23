import "server-only";
import { randomUUID } from "node:crypto";
import { after } from "next/server";
import { pushEnv, serverEnv } from "@/lib/env";
import { db } from "../db";
import { countError } from "../ops/errors";
import { contactDecision } from "../messages/service";
import { consume } from "../rate";
import { encrypt, vapid } from "./encrypt";
import { goodKeys, pushService } from "./endpoint";

/**
 * Call alerts (D-059): a message on a person's own device when someone calls and Connect is not
 * open there. Only for adults, only for direct calls, only where the person turned it on. It is
 * an extra: it can come late or not at all, so the ringing in the app and the email about a
 * missed call never depend on it. The caller is never told whether it was sent.
 */
const TIMEOUT_MS = 4000;
const DEVICES = 10;
const MISSED_TTL = 3600;

const local = () => ["localhost", "127.0.0.1"].includes(new URL(serverEnv().APP_URL).hostname);

type Me = { user: { id: string; isMinor?: boolean | null }; session: { id: string } };

/** Remembers this device for as long as this sign-in lasts. */
export async function addDevice(
  me: Me,
  sub: { endpoint: string; p256dh: string; auth: string },
): Promise<"ok" | "refused"> {
  if (!pushEnv() || me.user.isMinor) return "refused";
  if (!pushService(sub.endpoint, local()) || !goodKeys(sub)) return "refused";
  const prisma = db();
  // One browser rings for one person: whoever turned it on last.
  await prisma.pushSubscription.upsert({
    where: { endpoint: sub.endpoint },
    create: { id: randomUUID(), sessionId: me.session.id, ...sub },
    update: { sessionId: me.session.id, p256dh: sub.p256dh, auth: sub.auth },
  });
  const old = await prisma.pushSubscription.findMany({
    where: { session: { userId: me.user.id } },
    orderBy: { createdAt: "desc" },
    skip: DEVICES,
    select: { id: true },
  });
  await prisma.pushSubscription.deleteMany({ where: { id: { in: old.map((o) => o.id) } } });
  return "ok";
}

export async function removeDevice(me: Me, endpoint: string) {
  await db().pushSubscription.deleteMany({
    where: { endpoint, session: { userId: me.user.id } },
  });
}

export async function hasDevice(me: Me, endpoint: string): Promise<boolean> {
  return (await db().pushSubscription.count({ where: { endpoint, sessionId: me.session.id } })) > 0;
}

type Message =
  | { t: "ring"; call: string; name: string }
  | { t: "missed"; call: string; name: string; talk: string }
  | { t: "over"; call: string }
  | { t: "test" };

/** A name for a locked screen: one short line of plain text. */
const plain = (name: string) =>
  name
    .replace(/[\p{C}\s]+/gu, " ")
    .trim()
    .slice(0, 60);

const failure = (name: string) => ({ route: "call alerts", kind: "push", name, digest: null });

type Target = { id: string; endpoint: string; p256dh: string; auth: string };

async function post(to: Target, message: Message, ttl: number, urgency: "high" | "normal") {
  const keys = pushEnv();
  // Checked again here: the list may have changed since the device was added.
  if (!keys || ttl <= 0 || !pushService(to.endpoint, local())) return;
  const res = await fetch(to.endpoint, {
    method: "POST",
    redirect: "manual",
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: {
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: String(Math.floor(ttl)),
      Urgency: urgency,
      // A newer message about the same call replaces one that is still waiting.
      ...("call" in message ? { Topic: message.call.replaceAll("-", "") } : {}),
      Authorization: vapid(to.endpoint, keys, `mailto:${serverEnv().CONTACT_EMAIL}`),
    },
    body: new Uint8Array(encrypt(JSON.stringify(message), to)),
  }).catch(() => null);
  await res?.body?.cancel().catch(() => undefined);
  if (!res) return void countError(failure("NoAnswer"));
  // Gone, or made for keys that this server no longer has.
  if ([403, 404, 410].includes(res.status)) {
    await db().pushSubscription.deleteMany({ where: { id: to.id } });
  } else if (!res.ok) countError(failure(`Status${res.status}`));
}

const devicesOf = (userId: string, butSession?: string) =>
  db().pushSubscription.findMany({
    where: {
      session: {
        userId,
        expiresAt: { gt: new Date() },
        ...(butSession ? { id: { not: butSession } } : {}),
        user: { status: "active", deletionRequestedAt: null, isMinor: false },
      },
    },
    take: DEVICES,
  });

const load = (callId: string) =>
  db().directCall.findUnique({
    where: { id: callId },
    include: { caller: { select: { name: true } } },
  });

/** Alerts the devices of the person who is called. Never makes the caller wait. */
export function alertCall(callId: string, ringSeconds: number) {
  if (!pushEnv()) return;
  after(async () => {
    const call = await load(callId);
    if (call?.state !== "ringing") return;
    const devices = await devicesOf(call.calleeId);
    if (devices.length === 0) return;
    // They may have been blocked since the call began.
    if (!(await contactDecision(call.callerId, call.calleeId)).ok) return;
    const pair = `${call.callerId}:${call.calleeId}`;
    // Calling again and again still rings in the app, but not on a locked screen.
    if (!(await consume(`alert:${pair}`, 3, 600))) return;
    if (!(await consume(`alert-day:${pair}`, 10, 86_400))) return;
    // Only while it still rings: whoever ends it after this finds the mark and takes it off again.
    const marked = await db().directCall.updateMany({
      where: { id: call.id, state: "ringing" },
      data: { alertedAt: new Date() },
    });
    if (marked.count === 0) return;
    const left = ringSeconds - (Date.now() - call.createdAt.getTime()) / 1000;
    const message = { t: "ring", call: call.id, name: plain(call.caller.name) } as const;
    await Promise.allSettled(devices.map((d) => post(d, message, left, "high")));
  });
}

/**
 * Takes "is calling" off the screens again. talk: the conversation, when the call was missed.
 * answeredOn: the sign-in that answered, whose own page does this itself.
 */
export function alertOver(callId: string, how: { talk?: string; answeredOn?: string } = {}) {
  if (!pushEnv()) return;
  after(async () => {
    const call = await load(callId);
    if (!call?.alertedAt) return;
    const devices = await devicesOf(call.calleeId, how.answeredOn);
    if (devices.length === 0) return;
    const known = how.talk && (await contactDecision(call.callerId, call.calleeId)).ok;
    const message: Message = known
      ? { t: "missed", call: call.id, name: plain(call.caller.name), talk: how.talk! }
      : { t: "over", call: call.id };
    const ttl = known ? MISSED_TTL : 60;
    await Promise.allSettled(devices.map((d) => post(d, message, ttl, "normal")));
  });
}

/** A test alert for one device of this person. */
export async function alertTest(me: Me, endpoint: string): Promise<boolean> {
  const to = await db().pushSubscription.findFirst({
    where: { endpoint, sessionId: me.session.id },
  });
  if (!to) return false;
  await post(to, { t: "test" }, 60, "high");
  return true;
}
