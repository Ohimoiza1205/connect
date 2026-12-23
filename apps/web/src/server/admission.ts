import "server-only";
import { brakeOn } from "./brakes";
import { normaliseEmail, withoutDots } from "./crypto";
import { db } from "./db";
import { nextOf } from "./meetings/series";

/**
 * Who may make an account (D-072). Asked only once the emailed code was right (auth.ts), so nobody
 * can find out whether somebody else was invited. People who have an account are never asked.
 *
 * It keeps a private test private. It is no wall: a member can let someone in by inviting them.
 */
export type Admission = "yes" | "paused" | "not_invited";

/** The row in `brake` that holds the choice. Not a brake: it is meant to stay on. */
export const INVITE_ONLY = "invite_only";

export async function inviteOnly(): Promise<boolean> {
  const row = await db().brake.findUnique({ where: { key: INVITE_ONLY }, select: { on: true } });
  return row?.on ?? false;
}

/** The invitation on the owner's list for an address, also when Gmail's dots are written otherwise. */
async function onTheList(address: string): Promise<string | null> {
  const email = normaliseEmail(address);
  const plain = withoutDots(email);
  const found = await db().signupInvite.findMany({
    where: plain.endsWith("@gmail.com")
      ? { OR: [{ email: { endsWith: "@gmail.com" } }, { email: { endsWith: "@googlemail.com" } }] }
      : { email },
    select: { id: true, email: true },
  });
  return found.find((i) => withoutDots(i.email) === plain)?.id ?? null;
}

/** Once the account is finished. Not before: a slip in the birth year must not use it up. */
export async function invitationUsed(address: string) {
  const id = await onTheList(address);
  if (id) await db().signupInvite.deleteMany({ where: { id } });
}

/** A guest is told about accounts after the meeting, so its invitation counts a little longer. */
const AFTER_MEETING = 7 * 86_400_000;

export async function admission(address: string): Promise<Admission> {
  if (await brakeOn("signups")) return "paused";
  if (!(await inviteOnly())) return "yes";
  const email = normaliseEmail(address);
  const prisma = db();
  if (await onTheList(email)) return "yes";
  // Codes and links of classes and meetings do not count: they are passed on and never end.
  const toClass = await prisma.classInvite.findFirst({
    where: {
      email,
      expiresAt: { gt: new Date() },
      classroom: {
        archivedAt: null,
        owner: { status: "active", deletionRequestedAt: null },
      },
    },
    select: { id: true },
  });
  if (toClass) return "yes";
  const toMeetings = await prisma.meeting.findMany({
    where: {
      status: "scheduled",
      kind: "scheduled",
      host: { status: "active", deletionRequestedAt: null },
      invites: { some: { email } },
    },
    include: { changes: true },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  const recently = new Date(Date.now() - AFTER_MEETING);
  return toMeetings.some((m) => nextOf(m, recently) !== null) ? "yes" : "not_invited";
}
