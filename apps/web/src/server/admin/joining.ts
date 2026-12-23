import "server-only";
import { randomUUID } from "node:crypto";
import { serverEnv } from "@/lib/env";
import { INVITE_ONLY } from "../admission";
import { normaliseEmail } from "../crypto";
import { db } from "../db";
import { dropWaiting, problemsWith } from "../email/history";
import { queueEmails } from "../email/outbox";
import { signupInviteEmail } from "../mail";

/** How many addresses fit into one go. */
export const MAX_ADDRESSES = 100;
/** An address nobody used is forgotten after this long. */
export const SIGNUP_INVITE_DAYS = 60;

/** The list, each with what became of the email: put in line is not yet sent. */
export async function signupInvites() {
  const list = await db().signupInvite.findMany({
    orderBy: { createdAt: "desc" },
    take: 500,
    select: { id: true, email: true, createdAt: true, emailedAt: true },
  });
  const problems = await problemsWith(
    "signup_invite",
    list.filter((i) => i.emailedAt).map((i) => i.email),
  );
  return list.map((i) => ({ ...i, problem: problems.get(i.email) ?? null }));
}

/** False when it was already that way. */
export async function setInviteOnly(on: boolean, staffId: string): Promise<boolean> {
  const prisma = db();
  const key = INVITE_ONLY;
  await prisma.brake.createMany({ data: [{ key, on: false }], skipDuplicates: true });
  const r = await prisma.brake.updateMany({
    where: { key, on: !on },
    data: { on, staffId, reason: null, changedAt: new Date() },
  });
  return r.count === 1;
}

/** Puts addresses on the list. Those that have an account are left out: they can sign in. */
export async function invitePeople(
  addresses: string[],
  write: boolean,
  staff: { id: string; name: string },
) {
  const prisma = db();
  const emails = [...new Set(addresses.map(normaliseEmail))];
  const members = new Set(
    (await prisma.user.findMany({ where: { email: { in: emails } }, select: { email: true } })).map(
      (u) => normaliseEmail(u.email),
    ),
  );
  const added = emails.filter((e) => !members.has(e));
  const now = new Date();
  for (const email of added) {
    await prisma.signupInvite.upsert({
      where: { email },
      create: { id: randomUUID(), email, staffId: staff.id, emailedAt: write ? now : null },
      // Again is a new invitation, with its time starting over.
      update: { staffId: staff.id, createdAt: now, ...(write ? { emailedAt: now } : {}) },
    });
  }
  if (write) {
    const link = new URL("/sign-up", serverEnv().APP_URL).toString();
    await queueEmails(
      added.map((email) => ({
        kind: "signup_invite" as const,
        about: "signup_invite",
        email: signupInviteEmail(email, staff.name, link),
      })),
    );
  }
  return { added: added.length, members: members.size };
}

export async function uninvite(id: string): Promise<boolean> {
  const gone = await db().signupInvite.findUnique({ where: { id }, select: { email: true } });
  if (!gone) return false;
  await db().signupInvite.deleteMany({ where: { id } });
  await dropWaiting("signup_invite", gone.email);
  return true;
}
