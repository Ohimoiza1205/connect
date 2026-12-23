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
import { notify, unsubscribeLink } from "../notify/service";
import type { MeetingWithInvites } from "./attendees";
import { isAway, saidToHost } from "../meetings/absence";
import { dateOfCall } from "../meetings/series";
import { emailOn } from "../notify/types";
import { connectedIds } from "./live";
import { isKeptOut } from "./steps";

type Missing = { id: string; name: string; email: string; userId: string | null };
export type Absent = { missing: Missing[]; away: { id: string; name: string }[] };

/** How long before it begins people can be missed. */
const EARLY_MS = 15 * 60_000;
const NOBODY: Absent = { missing: [], away: [] };

/**
 * People the host asked who are neither in the call nor waiting to be let in. Someone who came
 * without signing in cannot be told apart from a guest, so they still stand here.
 */
export async function missingFrom(m: MeetingWithInvites, now = new Date()): Promise<Absent> {
  if (m.kind !== "scheduled" || m.classroom || m.invites.length === 0) return NOBODY;
  // Nobody is missing from a meeting that is not on yet: the host only looks in.
  const date = dateOfCall(m, now);
  if (!date || date.start.getTime() - now.getTime() > EARLY_MS) return NOBODY;
  const [here, places, invites, faces] = await Promise.all([
    connectedIds(m),
    db().meetingAttendee.findMany({
      where: { meetingId: m.id, userId: { not: null } },
      select: { id: true, userId: true, state: true, askFirst: true },
    }),
    db().meetingInvite.findMany({
      where: { meetingId: m.id },
      orderBy: { createdAt: "asc" },
      select: { id: true, userId: true, email: true, absences: true },
    }),
    facesFor({ id: m.hostId }, [{ id: m.id, hostId: m.hostId, hostName: "" }]),
  ]);
  const names = faces.get(m.id)!.names;
  const said = await saidToHost(m.hostId, invites);
  // Someone who signed up after they were asked is found by their address.
  const late = await db().user.findMany({
    where: { email: { in: invites.filter((i) => !i.userId).map((i) => i.email) } },
    select: { id: true, email: true },
  });
  const accountOf = new Map(late.map((u) => [normaliseEmail(u.email), u.id]));
  const present = new Set(
    places
      // Someone the host sent away is not missed, and gets no invitation back.
      .filter((p) => here.has(p.id) || p.state === "waiting" || isKeptOut(p))
      .map((p) => p.userId),
  );
  const out: Absent = { missing: [], away: [] };
  for (const i of invites) {
    const userId = i.userId ?? accountOf.get(i.email) ?? null;
    if (userId && (present.has(userId) || userId === m.hostId)) continue;
    const name = names.get(i.id) ?? i.email;
    // They said so before: nobody has to be told that the host waits for them.
    if (isAway(said.get(i.id), date)) out.away.push({ id: i.id, name });
    else out.missing.push({ id: i.id, name, email: i.email, userId });
  }
  return out;
}

/** Whether the host is in the call themselves. A co-host being there is not the same. */
export async function hostIsIn(m: MeetingWithInvites): Promise<boolean> {
  const place = await db().meetingAttendee.findUnique({
    where: { meetingId_userId: { meetingId: m.id, userId: m.hostId } },
    select: { id: true },
  });
  return place !== null && (await connectedIds(m)).has(place.id);
}

/**
 * Tells everyone who is missing that the host is there now. Everyone gets the same email. Null when
 * the host has written to too many people today.
 */
export async function remindMissing(
  m: MeetingWithInvites,
  host: { id: string; name: string },
): Promise<number | null> {
  const { missing } = await missingFrom(m);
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
  const accounts = await db().user.findMany({
    where: { id: { in: missing.flatMap((p) => p.userId ?? []) } },
    select: {
      id: true,
      notificationPrefs: { select: { type: true, email: true } },
    },
  });
  const settings = new Map(accounts.map((u) => [u.id, u.notificationPrefs]));
  const mayEmail = (p: Missing) =>
    !silent.has(p.email) &&
    (!p.userId || emailOn("meeting_reminder", settings.get(p.userId) ?? []));
  await Promise.all([
    queueEmails(
      missing
        .filter((p) => mayEmail(p) && !closed.has(p.email))
        .map((p) => ({
          kind: "meeting_waits" as const,
          about: `meeting:${m.id}`,
          email: hostWaitsEmail(p.email, {
            title: m.title,
            host: host.name,
            link: meetingLink(m.code),
            stop: p.userId
              ? {
                  link: unsubscribeLink(p.userId, "meeting_reminder"),
                  oneClick: unsubscribeLink(p.userId, "meeting_reminder", "/api/unsubscribe"),
                }
              : null,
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
