import { allow, deny, type Decision } from "./types";

/** Whiteboard roles and capabilities from docs/USER_ROLES.md section 2 (Whiteboards). */
export type BoardRole = "owner" | "editor" | "viewer";

export type BoardAction =
  "view" | "draw" | "share" | "change_permissions" | "restore_version" | "export" | "delete";

export interface BoardContext {
  role: BoardRole;
  viewersCanExport: boolean;
  /** Handed in as homework: nobody changes or deletes it until the student takes it back. */
  locked?: boolean;
}

export function canOnBoard(ctx: BoardContext, action: BoardAction): Decision {
  const { role } = ctx;
  switch (action) {
    case "view":
      return allow;
    case "draw":
    case "restore_version":
      if (ctx.locked) return deny("handed_in");
      return role === "viewer" ? deny("view_only") : allow;
    case "export":
      return role !== "viewer" || ctx.viewersCanExport ? allow : deny("export_disabled");
    case "share":
    case "change_permissions":
      return role === "owner" ? allow : deny("owner_only");
    case "delete":
      if (ctx.locked) return deny("handed_in");
      return role === "owner" ? allow : deny("owner_only");
    default:
      return deny("unknown_action");
  }
}

export type LinkAccess = "none" | "view" | "edit";

/** Facts about a standalone board and the person opening it (D-029). */
export interface BoardFacts {
  isOwner: boolean;
  /** What the owner set for this person: a role, "removed", or null to follow the link. */
  memberRole: "editor" | "viewer" | "removed" | null;
  /** The owner gave it to this person by name, so it does not need the link. */
  direct?: boolean;
  linkAccess: LinkAccess;
  /**
   * The person's place in a class that has this board as classwork (Phase 11): teachers edit,
   * students view. "reviewer" is a teacher looking at a board a student handed in (Phase 12):
   * they view it, the student keeps it. Null when no such class.
   */
  classRole?: "teacher" | "student" | "reviewer" | null;
}

/**
 * Which role a signed-in person has on a standalone board, or null for no access. Boards are
 * shared by name or by link: turning the link off stops everyone who came by it. While it is on, the
 * owner can give one person a different role (a co-teacher who edits a view-only board) or
 * remove them.
 */
export function boardRoleFor(f: BoardFacts): BoardRole | null {
  if (f.isOwner) return "owner";
  const byClass: BoardRole | null =
    f.classRole === "teacher"
      ? "editor"
      : f.classRole === "student" || f.classRole === "reviewer"
        ? "viewer"
        : null;
  const byLink = linkRole(f);
  if (byClass === "editor" || byLink === "editor") return "editor";
  return byClass ?? byLink;
}

function linkRole(f: BoardFacts): BoardRole | null {
  if (f.memberRole === "removed" || (f.linkAccess === "none" && !f.direct)) return null;
  if (f.memberRole === "editor") return "editor";
  if (f.memberRole === "viewer") return "viewer";
  return f.linkAccess === "edit" || f.direct ? "editor" : "viewer";
}

/** Facts about a meeting's board: the person's place in the call. */
export interface MeetingBoardFacts {
  /** Admitted to the call right now, with this role; null when not in the call. */
  attendeeRole: "host" | "cohost" | "participant" | "guest" | null;
  attendeesCanDraw: boolean;
  /** The host let this one person draw. */
  drawAllowed?: boolean;
}

/**
 * The host owns the meeting's board; co-hosts always draw; others draw unless the host turned
 * that off, except whoever the host then lets draw.
 */
export function meetingBoardRoleFor(f: MeetingBoardFacts): BoardRole | null {
  if (f.attendeeRole === "host") return "owner";
  if (f.attendeeRole === null) return null;
  if (f.attendeeRole === "cohost") return "editor";
  return f.attendeesCanDraw || f.drawAllowed ? "editor" : "viewer";
}
