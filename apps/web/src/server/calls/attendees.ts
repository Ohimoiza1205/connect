import "server-only";
import { contactDecision, isBlocked } from "../messages/service";
import { randomUUID } from "node:crypto";
import type { Meeting } from "@/generated/prisma/client";
import { normaliseEmail, randomToken, sha256 } from "../crypto";
import { brakeOn } from "../brakes";
import { errorText, log } from "../ops/log";
import { db } from "../db";
import { closeSubjectConnections } from "../boards/collab";
import { tellClass } from "../classes/live";
import { hasPass } from "../meetings/pass";
import { joinRoute, type JoinRoute, type LobbySetting } from "../policy";
import type { DateChange, Series } from "../meetings/series";
import { notesDay } from "../meetings/notebook-rules";
import { GUESTS_PER_NETWORK } from "../limits";
import { consume } from "../rate";
import { closeMeeting, disconnectAttendee, isConnected } from "./live";
import { notify } from "../notify/service";
import { endCallRecord, type Ending } from "./history";
import { whoIsHere } from "./presence";
import { mediaToken, publishSources, roomService, serverMessage } from "./media";
import {
  allRooms,
  allowedSources,
  currentBreakout,
  effectiveRole,
  isModerator,
  meetingIsOpen,
  publicPermissions,
  roomName,
  type CallRole,
  type PublicPermissions,
} from "./rules";
import { recordingKind, type RecordingKind } from "./recording";
import { cameToLesson, lessonEnded, lessonFor, type MyLesson } from "../replay/live";
import { closeSession, sawLive, startSessionIfOver } from "./session";
import { MAX_WAITING, enterStep, type AttendeeState, type EnterResult } from "./steps";

export type Viewer = { id: string; name: string; email: string } | null;

export type MeetingWithInvites = Meeting & {
  /** Single dates of a repeating meeting that were moved or left out (D-065). */
  changes?: DateChange[];
  invites: { email: string; userId: string | null }[];
  /** For a class meeting (Phase 11): the class's active members count as invited. */
  classroom?: {
    id?: string;
    name?: string;
    archivedAt: Date | null;
    members: { userId: string; role: string }[];
  } | null;
  host?: { status: string };
  /** Guests are off because of the owner's brake, not the host's own setting. */
  guestsPaused?: boolean;
};

/** Enough of a meeting to work out roles (effectiveRole). */
type MeetingForRoles = Meeting & Pick<MeetingWithInvites, "classroom">;

/** New guests one meeting accepts in an hour. Generous for a webinar, too few to fill the disk. */
const MAX_NEW_GUESTS_PER_HOUR = 1000;

export async function meetingByCode(code: string): Promise<MeetingWithInvites | null> {
  const meeting = await db().meeting.findUnique({
    where: { code },
    include: {
      invites: { select: { email: true, userId: true } },
      changes: true,
      host: { select: { status: true } },
      classroom: {
        select: {
          id: true,
          name: true,
          archivedAt: true,
          members: { where: { state: "active" }, select: { userId: true, role: true } },
        },
      },
    },
  });
  // The owner's brake counts as "no guests" in every meeting, wherever that is asked.
  if (meeting?.allowGuests && (await brakeOn("guests"))) {
    return { ...meeting, allowGuests: false, guestsPaused: true };
  }
  return meeting;
}

/** Apply the join rules (D-025) for this viewer and browser. */
export function routeFor(m: MeetingWithInvites, viewer: Viewer, passCookie?: string): JoinRoute {
  // A practice call is for one person, whatever they do with its link.
  if (m.kind === "practice" && viewer?.id !== m.hostId) return "ended";
  const email = viewer ? normaliseEmail(viewer.email) : null;
  return joinRoute({
    status:
      m.status === "scheduled" && !meetingIsOpen(m)
        ? "ended"
        : (m.status as "scheduled" | "cancelled" | "ended"),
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

/** This browser's or account's place in the meeting, whatever its state. */
function placeOf(meetingId: string, viewer: Viewer, guestKey?: string) {
  if (viewer) {
    return db().meetingAttendee.findUnique({
      where: { meetingId_userId: { meetingId, userId: viewer.id } },
    });
  }
  if (!guestKey) return null;
  return db().meetingAttendee.findFirst({ where: { meetingId, keyHash: sha256(guestKey) } });
}

/**
 * The join rules, for someone who may already be in this session. A lock keeps new people out, not
 * someone the host let in. A passcode or guest setting that changed during the call, and the
 * owner's brake on guests, do not stop a person who is in the call at this moment: they come
 * through here again each time they change rooms.
 */
export async function routeNow(
  m: MeetingWithInvites,
  viewer: Viewer,
  passCookie: string | undefined,
  place: { id: string; state: string } | null,
): Promise<JoinRoute> {
  const route = routeFor(m, viewer, passCookie);
  if (place?.state !== "admitted") return route;
  if (route !== "locked" && route !== "sign_in" && route !== "passcode") return route;
  const again = routeFor({ ...m, locked: false }, viewer, passCookie);
  if (again !== "sign_in" && again !== "passcode") return again;
  if (!(await isConnected(m, place.id))) return again;
  return routeFor(
    { ...m, locked: false, allowGuests: true, passcodeHash: null },
    viewer,
    passCookie,
  );
}

/** For the page of a meeting link: the same answer that entering would give (guests included). */
export async function routeForPage(
  m: MeetingWithInvites,
  viewer: Viewer,
  passCookie: string | undefined,
  guestKey: string | undefined,
): Promise<{ meeting: MeetingWithInvites; route: JoinRoute }> {
  const current = (await startSessionIfOver(m)) ? ((await meetingByCode(m.code)) ?? m) : m;
  const place = await placeOf(m.id, viewer, guestKey);
  const route = await routeNow(current, viewer, passCookie, place);
  return {
    meeting: current,
    route: route === "join" && place?.askFirst && viewer?.id !== m.hostId ? "lobby" : route,
  };
}

export type EnterResponse =
  | (EnterResult & { kind: "refused" })
  /** hostHere: someone who can open the door is in the call and sees the request now. */
  | { kind: "waiting"; hostHere: boolean }
  | {
      kind: "admitted";
      url: string;
      token: string;
      attendeeId: string;
      isHost: boolean;
      role: CallRole;
      /** Who may chat, unmute, use the camera and share (HOST-05, SHARE-04). */
      permissions: PublicPermissions;
      /** The breakout room this person is in (HOST-06): null for the main room. */
      breakout: { room: number | null; count: number; endsAt: string | null };
      /** Who is recording right now (REC-03), or null. For a lesson: this person's part in it. */
      recording: {
        by: string;
        kind: RecordingKind;
        voiceId?: string | null;
        mine?: MyLesson | null;
      } | null;
      /** Signed in and 18 or over: may keep a lesson, and may have their voice in one (D-096). */
      adult: boolean;
    }
  /** The lobby is full, or many guests came from this network in the last hour. */
  | { kind: "full"; network?: true }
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
  /** Where the browser is, as a keyed hash: one machine cannot be a hundred guests. */
  network: string;
  passCookie: string | undefined;
  /** The sign-in used, so that signing out that device ends the call on it. */
  sessionId?: string;
}): Promise<{ response: EnterResponse; newGuestKey?: string }> {
  const { viewer } = opts;
  const prisma = db();
  const m = (await startSessionIfOver(opts.meeting))
    ? ((await meetingByCode(opts.meeting.code)) ?? opts.meeting)
    : opts.meeting;
  const isHost = viewer?.id === m.hostId;
  // A call between two people is open for as long as they may reach each other (D-063).
  if (m.kind === "call" && !(await mayBeInCall(m.id, viewer?.id))) {
    return { response: { kind: "refused", reason: "ended" } };
  }
  const existing = await placeOf(m.id, viewer, opts.guestKey);
  const route = await routeNow(m, viewer, opts.passCookie, existing);
  const step = enterStep(
    route,
    (existing?.state as AttendeeState | undefined) ?? null,
    existing
      ? {
          sinceMs: Date.now() - existing.updatedAt.getTime(),
          askFirst: existing.askFirst && !isHost,
        }
      : {},
  );
  if (step.kind === "refused") {
    const paused = m.guestsPaused && step.reason === "sign_in";
    return { response: paused ? { kind: "refused", reason: "guests_paused" } : step };
  }

  // Someone the host blocked can knock, and nobody hears it. Not said, because a block never is.
  if (
    viewer &&
    !m.classroom &&
    existing?.state !== "admitted" &&
    (await isBlocked(m.hostId, viewer.id))
  ) {
    return { response: { kind: "waiting", hostHere: false } };
  }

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
    if (
      !viewer &&
      !(await consume(`guests-net:${m.id}:${opts.network}`, GUESTS_PER_NETWORK, 3600))
    ) {
      return { response: { kind: "full", network: true } };
    }
    if (!viewer && !(await consume(`guests:${m.id}`, MAX_NEW_GUESTS_PER_HOUR, 3600))) {
      return { response: { kind: "full" } };
    }
    newGuestKey = viewer ? undefined : randomToken();
    const data = {
      id: randomUUID(),
      meetingId: m.id,
      userId: viewer?.id ?? null,
      displayName: viewer ? viewer.name : (opts.guestName as string),
      // The host and class teachers are worked out each time (effectiveRole), never stored.
      role: viewer ? "participant" : "guest",
      state: wanted,
      keyHash: newGuestKey ? sha256(newGuestKey) : null,
    };
    attendee = viewer
      ? // Two tabs at once: the second finds the first one's place instead of failing.
        await prisma.meetingAttendee.upsert({
          where: { meetingId_userId: { meetingId: m.id, userId: viewer.id } },
          create: data,
          update: {},
        })
      : await prisma.meetingAttendee.create({ data });
  } else if (
    attendee.state !== wanted &&
    !(attendee.state === "admitted" && wanted === "waiting")
  ) {
    // Only from the state the decision was made on: a host's "remove" that lands meanwhile wins.
    const change = {
      state: wanted,
      ...(viewer ? { displayName: viewer.name } : {}),
      // A new session starts with the ordinary role: co-hosts are chosen each time.
      ...(attendee.state === "ended" || attendee.state === "ask" ? { role: "participant" } : {}),
    };
    const moved = await prisma.meetingAttendee.updateMany({
      where: { id: attendee.id, state: attendee.state },
      data: change,
    });
    if (moved.count === 1) {
      attendee = { ...attendee, ...change };
    } else {
      // Something changed it first: another tab of theirs, or the host. Answer from what it is now.
      attendee = await prisma.meetingAttendee.findUnique({ where: { id: attendee.id } });
      if (!attendee) return { response: { kind: "waiting", hostHere: true } };
    }
  }
  if (attendee.state === "removed" || attendee.state === "denied") {
    return { response: { kind: "refused", reason: attendee.state } };
  }

  if (attendee.state !== "admitted") {
    const { hostSide } = await whoIsHere(m);
    if (!hostSide) await tellHost(m);
    return { response: { kind: "waiting", hostHere: hostSide }, newGuestKey };
  }
  if (existing?.state !== "admitted") {
    // They could have been removed from the class or the guest list while this ran. Whoever removes
    // them does that first and clears their place second, so looking again after taking the place
    // means one of the two always sees the other.
    const fresh = await meetingByCode(m.code);
    if (!fresh || routeFor(fresh, viewer, opts.passCookie) !== route) {
      await prisma.meetingAttendee.deleteMany({ where: { id: attendee.id, state: "admitted" } });
      return { response: { kind: "waiting", hostHere: true } };
    }
  }
  if (attendee.sessionId !== (opts.sessionId ?? null)) {
    await prisma.meetingAttendee.updateMany({
      where: { id: attendee.id },
      data: { sessionId: opts.sessionId ?? null },
    });
  }
  await sawLive(m.id);
  // Coming back to a link that never ended: "last used" moves on, for what is kept and shown.
  if (existing && Date.now() - existing.updatedAt.getTime() > 10 * 60_000) {
    await prisma.meetingAttendee.updateMany({
      where: { id: attendee.id },
      data: { updatedAt: new Date() },
    });
  }
  const role = effectiveRole(m, attendee);
  if (viewer) {
    await rememberVisit(m, viewer.id);
    // A teacher opening the door. A teacher coming back to a full room is no news.
    if (m.classroom && isModerator(role) && (await whoIsHere(m)).people === 0)
      await tellClass(m.id, m.code, viewer.id);
  }
  const breakout = currentBreakout(m, attendee);
  const lesson =
    m.recordingSince && m.recordingKind === "lesson" ? await lessonFor(m.id, viewer?.id) : null;
  if (lesson && viewer && breakout === null) await cameToLesson(m.id, viewer.id);
  const adult = viewer
    ? (
        await prisma.user.findUniqueOrThrow({
          where: { id: viewer.id },
          select: { isMinor: true },
        })
      ).isMinor === false
    : false;
  const media = await mediaToken({
    room: roomName(m.id, breakout),
    attendeeId: attendee.id,
    name: attendee.displayName + (role === "guest" ? " (Guest)" : ""),
    role,
    colourOf: attendee.userId ?? attendee.id,
    sources: allowedSources(m, { ...attendee, role }),
    draw: attendee.drawAllowed,
    keep: lesson?.mine ? null : lesson?.voiceId,
  });
  if (!media) return { response: { kind: "not_configured" }, newGuestKey };
  return {
    response: {
      kind: "admitted",
      ...media,
      attendeeId: attendee.id,
      isHost,
      role,
      permissions: publicPermissions(m),
      breakout: {
        room: breakout,
        count: m.breakoutCount,
        endsAt: m.breakoutCount > 0 ? (m.breakoutEndsAt?.toISOString() ?? null) : null,
      },
      recording: m.recordingSince
        ? { by: m.recordingBy ?? "Someone", kind: recordingKind(m), ...lesson }
        : null,
      adult,
    },
    newGuestKey,
  };
}

/** Whether this person is one of the two in a call, and nothing came between them since. */
async function mayBeInCall(meetingId: string, userId: string | undefined): Promise<boolean> {
  const call = await db().directCall.findFirst({
    where: { meetingId },
    select: { callerId: true, calleeId: true },
  });
  if (!call || !userId || (userId !== call.callerId && userId !== call.calleeId)) return false;
  const other = userId === call.callerId ? call.calleeId : call.callerId;
  return (await contactDecision(userId, other)).ok;
}

/** Keeps the day someone was here, which is what lets them read its notes later (D-047). */
export async function rememberVisit(m: Pick<Meeting, "id" | "kind"> & Series, userId: string) {
  if (m.kind === "call" || m.kind === "practice") return;
  await db().meetingVisit.createMany({
    data: [{ meetingId: m.id, userId, day: notesDay(m, new Date()) }],
    skipDuplicates: true,
  });
}

/**
 * Someone knocked and nobody who can open the door is in the call. The host hears it once in ten
 * minutes at most. A guest chose their own name, so it is not repeated here.
 */
async function tellHost(m: MeetingWithInvites) {
  if (!(await consume(`knock:${m.id}`, 1, 600))) return;
  await notify([m.hostId], {
    type: "meeting_waiting",
    title: `Someone is waiting to join ${m.title}`,
    href: `/m/${m.code}`,
  });
}

/** People waiting in the lobby, for the host's People panel. */
export async function lobbyList(meetingId: string) {
  return db().meetingAttendee.findMany({
    where: { meetingId, state: "waiting" },
    orderBy: { createdAt: "asc" },
    select: { id: true, displayName: true, role: true, createdAt: true, updatedAt: true },
    take: MAX_WAITING,
  });
}

export async function decideLobby(meetingId: string, attendeeId: string | "all", admit: boolean) {
  await db().meetingAttendee.updateMany({
    where: { meetingId, state: "waiting", ...(attendeeId === "all" ? {} : { id: attendeeId }) },
    data: admit ? { state: "admitted", askFirst: false } : { state: "denied" },
  });
  // The host knows them: a lecture with more than 40 guests in one building comes in by turns.
  // Someone who floods the lobby gets no further, because nobody admits them.
  if (admit) {
    await db().rateBucket.deleteMany({
      where: { key: { startsWith: `guests-net:${meetingId}:` } },
    });
  }
}

/**
 * Whether this signed-in person runs the meeting: the host, or a co-host who is in the call.
 * Guests are never co-hosts, so a session is always needed.
 */
export async function moderatorRole(
  meeting: MeetingWithInvites,
  userId: string,
): Promise<"host" | "cohost" | null> {
  if (meeting.hostId === userId) return "host";
  const a = await db().meetingAttendee.findUnique({
    where: { meetingId_userId: { meetingId: meeting.id, userId } },
    select: { role: true, state: true, userId: true },
  });
  return a?.state === "admitted" && effectiveRole(meeting, a) === "cohost" ? "cohost" : null;
}

export const MODERATE_ACTIONS = [
  "mute",
  "stop_video",
  "remove",
  "lock",
  "unlock",
  "end",
  "share_everyone",
  "share_host",
  "stop_share",
  "chat_on",
  "chat_off",
  "unmute_on",
  "unmute_off",
  "camera_on",
  "camera_off",
  "allow_talk",
  "revoke_talk",
  "allow_draw",
  "revoke_draw",
  "cohost",
  "uncohost",
] as const;
export type ModerateAction = (typeof MODERATE_ACTIONS)[number];

/** Actions only the host can take: ending the meeting and choosing co-hosts. */
export const HOST_ONLY: readonly ModerateAction[] = ["end", "cohost", "uncohost"];

const SETTINGS: Partial<Record<ModerateAction, Partial<Meeting>>> = {
  share_everyone: { screenShare: "everyone" },
  share_host: { screenShare: "host" },
  chat_on: { chatAllowed: true },
  chat_off: { chatAllowed: false },
  unmute_on: { unmuteAllowed: true },
  unmute_off: { unmuteAllowed: false },
  camera_on: { cameraAllowed: true },
  camera_off: { cameraAllowed: false },
};

/**
 * Push the meeting's current permissions to everyone already in any of its rooms. LiveKit then
 * stops any track the new permission no longer allows, and the call screens update their
 * controls from the "perm" message.
 */
export async function syncPermissions(meeting: MeetingForRoles) {
  const rooms = roomService();
  if (!rooms) return;
  const attendees = new Map(
    (
      await db().meetingAttendee.findMany({
        where: { meetingId: meeting.id, state: "admitted" },
        select: { id: true, role: true, userId: true, talkAllowed: true, drawAllowed: true },
      })
    ).map((a) => [a.id, { ...a, role: effectiveRole(meeting, a) }]),
  );
  await Promise.all(
    allRooms(meeting.id, meeting.breakoutCount).map(async (room) => {
      const people = await rooms.listParticipants(room).catch(() => []);
      await Promise.all(
        people.map((p) => {
          const a = attendees.get(p.identity);
          if (!a) return null;
          return rooms
            .updateParticipant(room, p.identity, {
              attributes: { role: a.role, draw: a.drawAllowed ? "1" : "" },
              permission: {
                canSubscribe: true,
                canPublish: true,
                canPublishData: true,
                canPublishSources: publishSources(allowedSources(meeting, a)),
              },
            })
            .catch(() => undefined);
        }),
      );
      await serverMessage(rooms, room, { t: "perm", ...publicPermissions(meeting) });
    }),
  );
}

/** Nobody but the hosts keeps a pen that was given to one person. */
export async function takePensBack(meeting: MeetingForRoles) {
  const { count } = await db().meetingAttendee.updateMany({
    where: { meetingId: meeting.id, drawAllowed: true },
    data: { drawAllowed: false },
  });
  if (count > 0) await syncPermissions(meeting);
}

/** Kinds of meeting that end for good. The others can start again next time. */
const ONCE = ["instant", "call", "practice"];

/** The call is over for everyone in it. */
export async function endMeeting(meeting: Meeting, by: Ending = "host") {
  const prisma = db();
  // Everyone leaves every room.
  await prisma.$transaction(async (tx) => {
    await closeSession(tx, meeting.id, new Date());
    // The next person to come in opens a new session.
    await tx.meeting.update({
      where: { id: meeting.id },
      data: {
        seenLiveAt: new Date(),
        ...(ONCE.includes(meeting.kind) ? { status: "ended" } : {}),
      },
    });
  });
  if (meeting.recordingSince && meeting.recordingKind === "lesson") await lessonEnded(meeting.id);
  // A history with a gap is better than a call that cannot be ended.
  await endCallRecord(meeting.id, by).catch((error) =>
    log("warn", "call_history_failed", { error: errorText(error) }),
  );
  // After the database says it is over, so nobody can slip back in between.
  await closeMeeting(meeting);
}

/** Host and co-host controls. Media changes go through LiveKit's server API, never the browser. */
export async function moderate(
  meeting: MeetingForRoles,
  action: ModerateAction,
  target?: { identity: string; trackSid?: string },
  by: Ending = "host",
): Promise<boolean> {
  const prisma = db();
  const rooms = roomService();
  const setting = SETTINGS[action];
  if (setting) {
    // Saved on the meeting for people who join later, and pushed to everyone already in it.
    const updated = await prisma.meeting.update({ where: { id: meeting.id }, data: setting });
    await syncPermissions({ ...updated, classroom: meeting.classroom });
    return true;
  }
  if (action === "lock" || action === "unlock") {
    await prisma.meeting.update({
      where: { id: meeting.id },
      data: { locked: action === "lock" },
    });
    return true;
  }
  if (action === "end") {
    await endMeeting(meeting, by);
    return true;
  }

  // Everything else acts on one person in the call.
  if (!target) return false;
  const attendee = await prisma.meetingAttendee.findFirst({
    where: { id: target.identity, meetingId: meeting.id, state: "admitted" },
  });
  if (!attendee || attendee.userId === meeting.hostId) return false;
  const inRoom = currentBreakout(meeting, attendee);
  const room = roomName(meeting.id, inRoom);
  switch (action) {
    case "mute":
    case "stop_video":
    case "stop_share":
      if (!rooms || !target.trackSid) return false;
      await rooms.mutePublishedTrack(room, attendee.id, target.trackSid, true);
      return true;
    case "remove":
      await prisma.meetingAttendee.update({
        where: { id: attendee.id },
        data: { state: "removed", talkAllowed: false, drawAllowed: false },
      });
      await disconnectAttendee(meeting, attendee);
      return true;
    case "allow_draw":
    case "revoke_draw": {
      const draw = action === "allow_draw";
      await prisma.meetingAttendee.update({
        where: { id: attendee.id },
        data: { drawAllowed: draw },
      });
      // The board opens again for this person alone, with or without the pen.
      await closeSubjectConnections(attendee.userId ?? `guest:${attendee.id}`);
      await rooms
        ?.updateParticipant(room, attendee.id, { attributes: { draw: draw ? "1" : "" } })
        .catch(() => undefined);
      if (rooms && draw) await serverMessage(rooms, room, { t: "you", action }, [attendee.id]);
      return true;
    }
    case "allow_talk":
    case "revoke_talk":
    case "cohost":
    case "uncohost": {
      if ((action === "cohost" || action === "uncohost") && !attendee.userId) return false;
      const data =
        action === "cohost" || action === "uncohost"
          ? { role: action === "cohost" ? "cohost" : "participant" }
          : { talkAllowed: action === "allow_talk" };
      const saved = await prisma.meetingAttendee.update({ where: { id: attendee.id }, data });
      const updated = { ...saved, role: effectiveRole(meeting, saved) };
      await rooms
        ?.updateParticipant(room, attendee.id, {
          attributes: { role: updated.role },
          permission: {
            canSubscribe: true,
            canPublish: true,
            canPublishData: true,
            canPublishSources: publishSources(allowedSources(meeting, updated)),
          },
        })
        .catch(() => undefined);
      if (rooms && (action === "allow_talk" || action === "cohost")) {
        await serverMessage(rooms, room, { t: "you", action }, [attendee.id]);
      }
      return true;
    }
    default:
      return false;
  }
}

/**
 * The person's admitted place in the call (user or guest cookie) with their role right now, or
 * null.
 */
export async function admittedAttendee(
  meeting: MeetingWithInvites,
  viewer: Viewer,
  guestKey?: string,
  lately = false,
) {
  const a = await placeOf(meeting.id, viewer, guestKey);
  if (!a) return null;
  // "ask" is how a removal is kept once the session is over (closeSession).
  const was =
    lately &&
    ["removed", "ended", "ask"].includes(a.state) &&
    Date.now() - a.updatedAt.getTime() < 3_600_000;
  return a.state === "admitted" || was ? { ...a, role: effectiveRole(meeting, a) } : null;
}
