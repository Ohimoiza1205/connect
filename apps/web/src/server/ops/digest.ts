import "server-only";
import { accountsEnv } from "@/lib/env";
import { db } from "../db";
import { queueEmails } from "../email/outbox";
import { signupDigestEmail } from "../mail";
import { canStaff } from "../policy/staff";

/**
 * Daily sign-up summary (ADM 3.4) for staff who chose "daily": yesterday's new accounts (UTC day),
 * name and email only. Sent by the first jobs tick of each UTC day; nothing is sent for a day
 * with no sign-ups.
 */
export async function sendSignupDigest(now = new Date()) {
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const start = new Date(end.getTime() - 24 * 3600_000);
  const day = start.toISOString().slice(0, 10);
  const staff = (
    await db().staffMember.findMany({
      where: { notifySignups: "daily", removedAt: null },
      select: { id: true, email: true, role: true },
    })
  ).filter((s) => canStaff(s.role, "view_user_detail").allowed);
  if (staff.length === 0) return { day, people: 0, sent: 0 };
  const people = await db().user.findMany({
    where: {
      createdAt: { gte: start, lt: end },
      onboardedAt: { not: null },
      status: { not: "pending_guardian" },
    },
    select: { name: true, email: true },
    orderBy: { createdAt: "asc" },
    take: 500,
  });
  if (people.length === 0) return { day, people: 0, sent: 0 };
  const link = `${accountsEnv().APP_URL}/admin/signups`;
  await queueEmails(
    staff.map((s) => ({
      kind: "signup" as const,
      email: signupDigestEmail(s.email, day, people, link),
      dedupeKey: `signup-digest:${day}:${s.id}`,
    })),
  );
  return { day, people: people.length, sent: staff.length };
}
