import { allow, deny, type Decision } from "./types";

/** Meeting roles and capabilities from docs/USER_ROLES.md section 2 (Meetings). */
export type MeetingRole = "host" | "cohost" | "participant" | "guest";

export type MeetingAction =
  | "join"
  | "admit_from_waiting_room"
  | "moderate_participant" // mute others, stop their video, remove them
  | "lock_meeting"
  | "assign_cohost"
  | "change_permissions"
  | "start_cloud_recording"
  | "share_screen"
  | "use_whiteboard"
  | "chat"
  | "end_for_all";

/** Host-controlled switches for what participants and guests may do (HOST-05). */
export interface MeetingPermissions {
  participantsCanShare: boolean;
  participantsCanUseWhiteboard: boolean;
  participantsCanChat: boolean;
  cohostsCanRecord: boolean;
}

export const defaultMeetingPermissions: MeetingPermissions = {
  participantsCanShare: false,
  participantsCanUseWhiteboard: true,
  participantsCanChat: true,
  cohostsCanRecord: false,
};

export interface MeetingContext {
  role: MeetingRole;
  /** Guests enter only after the host admits them (MEET-07). */
  admitted: boolean;
  permissions: MeetingPermissions;
}

const HOST_ONLY: ReadonlySet<MeetingAction> = new Set(["assign_cohost", "end_for_all"]);
const HOSTS: ReadonlySet<MeetingAction> = new Set([
  "admit_from_waiting_room",
  "moderate_participant",
  "lock_meeting",
  "change_permissions",
]);

export function canInMeeting(ctx: MeetingContext, action: MeetingAction): Decision {
  const { role, permissions } = ctx;
  const isHost = role === "host";
  const isHostLike = role === "host" || role === "cohost";

  if (action === "join") {
    if (role === "guest" && !ctx.admitted) return deny("guest_not_admitted");
    return allow;
  }
  if (role === "guest" && !ctx.admitted) return deny("guest_not_admitted");

  if (HOST_ONLY.has(action)) return isHost ? allow : deny("host_only");
  if (HOSTS.has(action)) return isHostLike ? allow : deny("host_or_cohost_only");

  switch (action) {
    case "start_cloud_recording":
      if (isHost) return allow;
      if (role === "cohost" && permissions.cohostsCanRecord) return allow;
      return deny("recording_not_permitted");
    case "share_screen":
      return isHostLike || permissions.participantsCanShare
        ? allow
        : deny("sharing_disabled_by_host");
    case "use_whiteboard":
      return isHostLike || permissions.participantsCanUseWhiteboard
        ? allow
        : deny("whiteboard_disabled_by_host");
    case "chat":
      return isHostLike || permissions.participantsCanChat ? allow : deny("chat_disabled_by_host");
    default:
      return deny("unknown_action");
  }
}

/** Lobby setting of a meeting (D-025): who waits to be admitted. */
export type LobbySetting = "uninvited" | "everyone" | "nobody";

export interface JoinFacts {
  status: "scheduled" | "cancelled" | "ended";
  isHost: boolean;
  signedIn: boolean;
  /** Signed in with an account whose email was invited. */
  isInvited: boolean;
  lobby: LobbySetting;
  allowGuests: boolean;
  locked: boolean;
  hasPasscode: boolean;
  passcodeOk: boolean;
}

export type JoinRoute =
  "join" | "lobby" | "passcode" | "locked" | "sign_in" | "cancelled" | "ended";

/**
 * Where a person goes when they open a meeting link (D-025). The host always gets in. Invited,
 * signed-in people join directly unless the host sends everyone to the lobby. Guests and
 * uninvited people wait in the lobby. A passcode, when set, is asked before the lobby.
 */
export function joinRoute(f: JoinFacts): JoinRoute {
  if (f.status === "cancelled") return "cancelled";
  if (f.status === "ended") return "ended";
  if (f.isHost) return "join";
  if (f.locked) return "locked";
  if (!f.signedIn && !f.allowGuests) return "sign_in";
  if (f.hasPasscode && !f.passcodeOk) return "passcode";
  if (f.lobby === "nobody") return "join";
  if (f.lobby === "everyone") return "lobby";
  return f.signedIn && f.isInvited ? "join" : "lobby";
}
