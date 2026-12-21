import { allow, deny, type Decision } from "./types";

/** Classroom roles and capabilities from docs/USER_ROLES.md section 2 (Classrooms). */
export type ClassRole = "owner" | "coteacher" | "student";

export type ClassAction =
  | "view"
  | "edit_details"
  | "invite_member"
  | "remove_member"
  | "post_announcement"
  | "comment"
  | "add_material"
  | "create_assignment"
  | "grade"
  | "view_all_submissions"
  /** Hand in work for an assignment (students only, Phase 12). */
  | "submit_work"
  /** Private comments on a student's work, between that student and the teachers. */
  | "private_comment"
  | "start_class_meeting"
  | "archive_or_delete"
  | "transfer_ownership"
  | "leave";

export interface ClassSettings {
  studentsCanPost: boolean;
  studentsCanComment: boolean;
}

export interface ClassContext {
  role: ClassRole;
  settings: ClassSettings;
  /** For remove_member: the role of the member being removed. */
  targetRole?: ClassRole;
  /** Archived classes are read-only until the owner restores them (CLS-07). */
  archived?: boolean;
}

/** What still works in an archived class. */
const WHILE_ARCHIVED: ReadonlySet<ClassAction> = new Set([
  "view",
  "leave",
  "archive_or_delete",
  "transfer_ownership",
]);

const TEACHERS: ReadonlySet<ClassAction> = new Set([
  "edit_details",
  "invite_member",
  "add_material",
  "create_assignment",
  "grade",
  "view_all_submissions",
  "start_class_meeting",
]);

export function canInClass(ctx: ClassContext, action: ClassAction): Decision {
  const { role, settings } = ctx;
  const isTeacher = role === "owner" || role === "coteacher";

  if (action === "view") return allow;
  if (ctx.archived && !WHILE_ARCHIVED.has(action)) return deny("class_archived");
  if (TEACHERS.has(action)) return isTeacher ? allow : deny("teachers_only");

  switch (action) {
    case "remove_member":
      if (!isTeacher) return deny("teachers_only");
      if (ctx.targetRole === "owner") return deny("cannot_remove_owner");
      return allow;
    case "post_announcement":
      return isTeacher || settings.studentsCanPost ? allow : deny("posting_disabled");
    case "comment":
      return isTeacher || settings.studentsCanComment ? allow : deny("comments_disabled");
    case "archive_or_delete":
    case "transfer_ownership":
      return role === "owner" ? allow : deny("owner_only");
    case "leave":
      return role === "owner" ? deny("owner_must_transfer_first") : allow;
    case "submit_work":
      return role === "student" ? allow : deny("students_only");
    case "private_comment":
      return allow;
    default:
      return deny("unknown_action");
  }
}
