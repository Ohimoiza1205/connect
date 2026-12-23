import "server-only";
import { normaliseEmail } from "../crypto";
import { db } from "../db";
import { MEETING_MAIL_PER_DAY } from "../limits";
import { reserve } from "../rate";
import { queueEmails } from "../email/outbox";
import { hostWaitsEmail } from "../mail";
import { blockersOf } from "../messages/service";
import { facesFor } from "../meetings/faces";
import { meetingLink } from "../meetings/service";
import { notify } from "../notify/service";
import type { MeetingWithInvites } from "./attendees";
import { connectedIds } from "./live";

type Missing = { id: string; name: string; email: string; userId: string | null };

/**
 * People the host asked who are neither in the call nor waiting to be let in. Someone who came
 * without signing in cannot be told apart from a guest, so they still stand here.
 */
export async function missingFrom(m: MeetingWithInvites): Promise<Missing[]> {
  if (m.kind !== "scheduled" || m.classroom || m.invites.length === 0) return [];
  const [here, places, invites, faces] = await Promise.all([
    connectedIds(m),
    db().meetingAttendee.findMany({
      where: { meetingId: m.id, userId: { not: null } },
      select: { id: true, userId: true, state: true },
    }),
    db().meetingInvite.findMany({
      where: { meetingId: m.id },
      orderBy: { createdAt: "asc" },
      select: { id: true, userId: true, email: true },
    }),
    facesFor({ id: m.hostId }, [{ id: m.id, hostId: m.hostId, hostName: "" }], Infinity),
  ]);
  const shown = faces.get(m.id)!.shown;
  // Someone who signed up after they were asked is found by their address.
  const late = await db().user.findMany({
    where: { email: { in: invites.filter((i) => !i.userId).map((i) => i.email) } },
    select: { id: true, email: true },
  });
  const accountOf = new Map(late.map((u) => [normaliseEmail(u.email), u.id]));
  // Someone the host sent away is not missing, and is not asked back by an email to everybody.
  const away = new Set(
    places.filter((p) => p.state === "removed" || p.state === "denied").map((p) => p.userId),
  );
  const present = new Set(
    places.filter((p) => here.has(p.id) || p.state === "waiting").map((p) => p.userId),
  );
  return invites.flatMap((i, n) => {
    const userId = i.userId ?? accountOf.get(i.email) ?? null;
    if (userId && (present.has(userId) || away.has(userId) || userId === m.hostId)) return [];
    return [{ id: i.id, name: shown[n]?.name ?? i.email, email: i.email, userId }];
  });
}

/**
 * Tells everyone who is missing that the host is there now. Everyone gets the same email. Null when
 * the host has written to too many people today.
 */
export async function remindMissing(
  m: MeetingWithInvites,
  host: { id: string; name: string },
): Promise<number | null> {
  const missing = await missingFrom(m);
  if (!(await reserve(`meeting-mail:${host.id}`, MEETING_MAIL_PER_DAY, 86_400, missing.length)))
    return null;
  // An account that is paused, or whose parent took back permission, cannot come.
  const closed = new Set(
    (
      await db().user.findMany({
        where: {
          email: { in: missing.map((p) => p.email) },
          OR: [{ status: { not: "active" } }, { deletionRequestedAt: { not: null } }],
        },
        select: { email: true },
      })
    ).map((u) => normaliseEmail(u.email)),
  );
  const silent = await blockersOf(
    host.id,
    missing.map((p) => p.email),
  );
  await Promise.all([
    queueEmails(
      missing
        .filter((p) => !silent.has(p.email) && !closed.has(p.email))
        .map((p) => ({
          kind: "meeting_waits" as const,
          about: `meeting:${m.id}`,
          email: hostWaitsEmail(p.email, {
            title: m.title,
            host: host.name,
            link: meetingLink(m.code),
          }),
        })),
    ),
    notify(
      missing.flatMap((p) => p.userId ?? []),
      {
        type: "meeting_reminder",
        title: `${host.name} is in ${m.title} now`,
        body: "You can join them.",
        href: `/m/${m.code}`,
        actorId: host.id,
      },
      { noEmail: true },
    ),
  ]);
  return missing.length;
}
