/**
 * Who may do what in a call (Phase 14, D-034). Pure functions, shared by the media token, host
 * controls and breakout rooms, so the rules live in one place and are unit tested.
 */

export type CallRole = "host" | "cohost" | "participant" | "guest";

/** Hosts and co-hosts run the meeting; nobody else can use host controls. */
export function isModerator(role: string): boolean {
  return role === "host" || role === "cohost";
}

/**
 * What a person is in this meeting right now. The host and a class's teachers follow from the
 * meeting and the class every time, never from what was stored when they first joined, so handing
 * a class over or removing a teacher takes effect at once. Only a co-host the host picked by hand
 * is stored ("cohost" on the attendee).
 */
export function effectiveRole(
  m: { hostId: string; classroom?: { members: { userId: string; role: string }[] } | null },
  a: { userId: string | null; role: string },
): CallRole {
  if (!a.userId) return "guest";
  if (a.userId === m.hostId) return "host";
  const inClass = m.classroom?.members.find((c) => c.userId === a.userId)?.role;
  if (inClass === "owner" || inClass === "coteacher") return "cohost";
  return a.role === "cohost" ? "cohost" : "participant";
}

/**
 * Whether anyone may be in this meeting now: it is not over, staff did not close it, its
 * class is not archived, and its host is not paused (a class meeting belongs to the class, so a paused teacher does not close it).
 * Used for joining, for whiteboards and for the check of live connections, so they cannot differ.
 */
export function meetingIsOpen(m: {
  status: string;
  closedUntil: Date | null;
  classroom?: { archivedAt: Date | null } | null;
  host?: { status: string };
}): boolean {
  if (m.status !== "scheduled") return false;
  if (m.closedUntil && m.closedUntil > new Date()) return false;
  if (m.classroom) return m.classroom.archivedAt === null;
  // Paused by staff, or a child whose parent took back permission.
  return m.host?.status !== "suspended" && m.host?.status !== "pending_guardian";
}

export type MeetingPermissions = {
  screenShare: string;
  chatAllowed: boolean;
  unmuteAllowed: boolean;
  cameraAllowed: boolean;
};

export type Sources = { camera: boolean; microphone: boolean; screen: boolean };

/**
 * The media a person may send. Hosts and co-hosts always may send everything. Others follow
 * the meeting's settings; the host can let one person talk while unmuting is off ("Allow to
 * talk"). LiveKit enforces the result, so a changed browser cannot get round it.
 */
export function allowedSources(
  m: MeetingPermissions,
  a: { role: string; talkAllowed?: boolean },
): Sources {
  if (isModerator(a.role)) return { camera: true, microphone: true, screen: true };
  return {
    camera: m.cameraAllowed,
    microphone: m.unmuteAllowed || Boolean(a.talkAllowed),
    screen: m.screenShare !== "host",
  };
}

/** Whether this person may send chat messages to the room. */
export function mayChat(m: { chatAllowed: boolean }, role: string): boolean {
  return m.chatAllowed || isModerator(role);
}

/** The permissions everyone in the call is told about (and shown in the People panel). */
export function publicPermissions(m: MeetingPermissions) {
  return {
    chat: m.chatAllowed,
    unmute: m.unmuteAllowed,
    camera: m.cameraAllowed,
    share: m.screenShare === "host" ? ("host" as const) : ("everyone" as const),
  };
}
export type PublicPermissions = ReturnType<typeof publicPermissions>;

/** Most breakout rooms at once (Zoom allows 100; 50 is plenty for a class or a workshop). */
export const MAX_BREAKOUTS = 50;
/** Longest timer a host can set on breakout rooms. */
export const MAX_BREAKOUT_MINUTES = 240;

/** The media room for the main call (the meeting id) or one of its breakout rooms. */
/** A LiveKit room name back to its meeting id: "<id>", or "<id>-b<n>" for a breakout room. */
export function meetingIdOfRoom(room: string): string {
  return room.replace(/-b\d+$/, "");
}

export function roomName(meetingId: string, breakout: number | null | undefined): string {
  return breakout ? `${meetingId}-b${breakout}` : meetingId;
}

/** Every media room of a meeting: the main room, then each open breakout room. */
export function allRooms(meetingId: string, breakoutCount: number): string[] {
  return [
    meetingId,
    ...Array.from({ length: breakoutCount }, (_, i) => roomName(meetingId, i + 1)),
  ];
}

/** The breakout room a person should be in now, or null for the main room. */
export function currentBreakout(
  m: { breakoutCount: number },
  a: { breakout: number | null; role: string },
): number | null {
  if (m.breakoutCount <= 0 || !a.breakout) return null;
  return a.breakout >= 1 && a.breakout <= m.breakoutCount ? a.breakout : null;
}

/**
 * Spread people evenly over `count` rooms in a random order (Zoom's "Assign automatically").
 * `random` is injectable for tests. Returns each person's room number from 1 to count.
 */
export function assignRooms(
  ids: readonly string[],
  count: number,
  random: () => number = Math.random,
): Map<string, number> {
  const order = [...ids];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return new Map(order.map((id, i) => [id, (i % count) + 1]));
}

/** "Room 3" style names; rooms are numbered, as in Zoom and Teams. */
export function breakoutLabel(n: number | null): string {
  return n ? `Room ${n}` : "Main room";
}
