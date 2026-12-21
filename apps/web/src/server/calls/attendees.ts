import "server-only";
import { randomUUID } from "node:crypto";
import type { Meeting } from "@/generated/prisma/client";
import { normaliseEmail, randomToken, sha256 } from "../crypto";
import { db } from "../db";
import { hasPass } from "../meetings/pass";
import { joinRoute, type JoinRoute, type LobbySetting } from "../policy";
import { mayShare, mediaToken, publishSources, roomService } from "./media";
import { MAX_WAITING, enterStep, type AttendeeState, type EnterResult } from "./steps";

export type Viewer = { id: string; name: string; email: string } | null;

export type MeetingWithInvites = Meeting & {
  invites: { email: string; userId: string | null }[];
  /** For a class meeting (Phase 11): the class's active members count as invited. */
  classroom?: { members: { userId: string }[] } | null;
};

export async function meetingByCode(code: string): Promise<MeetingWithInvites | null> {
  return db().meeting.findUnique({
    where: { code },
    include: {
      invites: { select: { email: true, userId: true } },
      classroom: { select: { members: { where: { state: "active" }, select: { userId: true } } } },
    },
  });
}

/** Apply the join rules (D-025) for this viewer and browser. */
export function routeFor(m: MeetingWithInvites, viewer: Viewer, passCookie?: string): JoinRoute {
  const email = viewer ? normaliseEmail(viewer.email) : null;
  return joinRoute({
    status: m.status as "scheduled" | "cancelled" | "ended",
    isHost: viewer?.id === m.hostId,
    signedIn: Boolean(viewer),
    isInvited: Boolean(
      viewer &&
      (m.invites.some((i) => i.userId === viewer.id || i.email === email) ||
        m.classroom?.members.some((cm) => cm.userId === viewer.id)),
    ),
    lobby: m.lobby as LobbySetting,
    allowGuests: m.allowGuests,
    locked: m.locked,
    hasPasscode: Boolean(m.passcodeHash),
    passcodeOk: m.passcodeHash ? hasPass(m.id, m.passcodeHash, passCookie) : true,
  });
}

export type EnterResponse =
  | (EnterResult & { kind: "waiting" | "refused" })
  | {
      kind: "admitted";
      url: string;
      token: string;
      attendeeId: string;
      isHost: boolean;
      /** Who may share their screen in this meeting (SHARE-04). */
      screenShare: "everyone" | "host";
    }
  | { kind: "full" }
  | { kind: "not_configured" };

/**
 * Ask to enter the call. Idempotent: the browser calls it again every few seconds while it
 * waits, and gets a media token once the host admits it. Guests are recognised by a random key
 * kept in an HttpOnly cookie; only its hash is stored.
 */
export async function enterMeeting(opts: {
  meeting: MeetingWithInvites;
  viewer: Viewer;
  guestKey: string | undefined;
  guestName: string | null;
  passCookie: string | undefined;
}): Promise<{ response: EnterResponse; newGuestKey?: string }> {
  const { meeting: m, viewer } = opts;
  const prisma = db();
  const route = routeFor(m, viewer, opts.passCookie);
  const isHost = viewer?.id === m.hostId;

  const existing = viewer
    ? await prisma.meetingAttendee.findUnique({
        where: { meetingId_userId: { meetingId: m.id, userId: viewer.id } },
      })
    : opts.guestKey
      ? await prisma.meetingAttendee.findFirst({
          where: { meetingId: m.id, keyHash: sha256(opts.guestKey) },
        })
      : null;

  const step = enterStep(route, (existing?.state as AttendeeState | undefined) ?? null);
  if (step.kind === "refused") return { response: step };

  let attendee = existing;
  let newGuestKey: string | undefined;
  const wanted = step.kind === "admitted" ? "admitted" : "waiting";
  if (!attendee) {
    if (!viewer && !opts.guestName) return { response: { kind: "refused", reason: "sign_in" } };
    if (wanted === "waiting") {
      const waiting = await prisma.meetingAttendee.count({
        where: { meetingId: m.id, state: "waiting" },
      });
      if (waiting >= MAX_WAITING) return { response: { kind: "full" } };
    }
    newGuestKey = viewer ? undefined : randomToken();
    attendee = await prisma.meetingAttendee.create({
      data: {
        id: randomUUID(),
        meetingId: m.id,
        userId: viewer?.id ?? null,
        displayName: viewer ? viewer.name : (opts.guestName as string),
        role: isHost ? "host" : viewer ? "participant" : "guest",
        state: wanted,
        keyHash: newGuestKey ? sha256(newGuestKey) : null,
      },
    });
  } else if (
    attendee.state !== wanted &&
    !(attendee.state === "admitted" && wanted === "waiting")
  ) {
    attendee = await prisma.meetingAttendee.update({
      where: { id: attendee.id },
      data: { state: wanted, ...(viewer ? { displayName: viewer.name } : {}) },
    });
  }

  if (attendee.state !== "admitted") return { response: { kind: "waiting" }, newGuestKey };
  const media = await mediaToken({
    meetingId: m.id,
    attendeeId: attendee.id,
    name: attendee.displayName + (attendee.role === "guest" ? " (Guest)" : ""),
    role: attendee.role as "host" | "participant" | "guest",
    canShare: mayShare(m, attendee.role),
  });
  if (!media) return { response: { kind: "not_configured" }, newGuestKey };
  return {
    response: {
      kind: "admitted",
      ...media,
      attendeeId: attendee.id,
      isHost,
      screenShare: m.screenShare === "host" ? "host" : "everyone",
    },
    newGuestKey,
  };
}

/** People waiting in the lobby, for the host's People panel. */
export async function lobbyList(meetingId: string) {
  return db().meetingAttendee.findMany({
    where: { meetingId, state: "waiting" },
    orderBy: { createdAt: "asc" },
    select: { id: true, displayName: true, role: true, createdAt: true },
    take: MAX_WAITING,
  });
}

export async function decideLobby(meetingId: string, attendeeId: string | "all", admit: boolean) {
  await db().meetingAttendee.updateMany({
    where: { meetingId, state: "waiting", ...(attendeeId === "all" ? {} : { id: attendeeId }) },
    data: { state: admit ? "admitted" : "denied" },
  });
}

export type ModerateAction =
  "mute" | "remove" | "lock" | "unlock" | "end" | "share_everyone" | "share_host" | "stop_share";

/** Host controls. Media changes go through LiveKit's server API, never through the browser. */
export async function moderate(
  meeting: Meeting,
  action: ModerateAction,
  target?: { identity: string; trackSid?: string },
): Promise<boolean> {
  const prisma = db();
  const rooms = roomService();
  switch (action) {
    case "lock":
    case "unlock":
      await prisma.meeting.update({
        where: { id: meeting.id },
        data: { locked: action === "lock" },
      });
      return true;
    case "share_everyone":
    case "share_host": {
      // Saved on the meeting for people who join later, and pushed to everyone already in the
      // call. LiveKit then stops any screen share the new permission no longer allows.
      const screenShare = action === "share_host" ? "host" : "everyone";
      await prisma.meeting.update({ where: { id: meeting.id }, data: { screenShare } });
      if (rooms) {
        const people = await rooms.listParticipants(meeting.id).catch(() => []);
        const roles = new Map(
          (
            await prisma.meetingAttendee.findMany({
              where: { meetingId: meeting.id, id: { in: people.map((p) => p.identity) } },
              select: { id: true, role: true },
            })
          ).map((a) => [a.id, a.role]),
        );
        await Promise.all(
          people.map((p) => {
            const role = roles.get(p.identity);
            if (!role || role === "host") return null;
            return rooms
              .updateParticipant(meeting.id, p.identity, {
                permission: {
                  canSubscribe: true,
                  canPublish: true,
                  canPublishData: true,
                  canPublishSources: publishSources(mayShare({ screenShare }, role)),
                },
              })
              .catch(() => undefined);
          }),
        );
      }
      return true;
    }
    case "stop_share":
    case "mute":
      if (!rooms || !target?.trackSid) return false;
      await rooms.mutePublishedTrack(meeting.id, target.identity, target.trackSid, true);
      return true;
    case "remove": {
      if (!target) return false;
      const attendee = await prisma.meetingAttendee.findFirst({
        where: { id: target.identity, meetingId: meeting.id },
      });
      if (!attendee || attendee.role === "host") return false;
      await prisma.meetingAttendee.update({
        where: { id: attendee.id },
        data: { state: "removed" },
      });
      await rooms?.removeParticipant(meeting.id, target.identity).catch(() => undefined);
      return true;
    }
    case "end":
      // Everyone leaves. Instant meetings and direct calls end for good; scheduled ones can
      // start again next time.
      await rooms?.deleteRoom(meeting.id).catch(() => undefined);
      await prisma.meetingAttendee.deleteMany({
        where: { meetingId: meeting.id, state: { in: ["waiting", "admitted"] } },
      });
      await prisma.meeting.update({
        where: { id: meeting.id },
        data: {
          locked: false,
          ...(meeting.kind === "instant" || meeting.kind === "call" ? { status: "ended" } : {}),
        },
      });
      return true;
  }
}

/** The person's admitted place in the call (user or guest cookie), or null. */
export async function admittedAttendee(meetingId: string, viewer: Viewer, guestKey?: string) {
  const prisma = db();
  const a = viewer
    ? await prisma.meetingAttendee.findUnique({
        where: { meetingId_userId: { meetingId, userId: viewer.id } },
      })
    : guestKey
      ? await prisma.meetingAttendee.findFirst({ where: { meetingId, keyHash: sha256(guestKey) } })
      : null;
  return a && a.state === "admitted" ? a : null;
}
