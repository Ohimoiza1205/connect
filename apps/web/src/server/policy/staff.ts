import { allow, deny, type Decision } from "./types";

/** Platform staff roles (USER_ROLES.md section 3). Separate from product accounts (ADM-AC-01). */
export const STAFF_ROLES = [
  "owner",
  "administrator",
  "support",
  "trust_safety",
  "operations",
  "auditor",
] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export const STAFF_ROLE_NAMES: Record<StaffRole, string> = {
  owner: "Owner",
  administrator: "Administrator",
  support: "Support agent",
  trust_safety: "Trust and safety",
  operations: "Operations engineer",
  auditor: "Auditor (read-only)",
};

export type StaffAction =
  | "view_overview"
  | "view_users"
  | "view_user_detail"
  | "view_analytics"
  | "suspend_account"
  | "force_sign_out"
  | "mark_for_deletion"
  | "view_security"
  | "view_audit"
  | "export_audit"
  /** Stop new accounts or guests for everyone (D-050). */
  | "pull_brakes"
  /** Choose who can make an account, and invite people to (D-072). */
  | "admit_people"
  | "view_legal"
  | "manage_staff"
  /** Read and close reports people send about others (COM-05). */
  | "handle_reports"
  /** Read and answer what people send with "Send feedback" (D-090). */
  | "handle_feedback"
  /** Operations page: service health, jobs, alerts, live meeting counts, storage (Phase 17). */
  | "view_operations"
  /** End a live meeting in an emergency, with a reason (ADM 3.6). */
  | "end_meeting"
  /** Mark alerts as handled. */
  | "resolve_alerts"
  /** Download aggregate reports as CSV (ADM 3.18). */
  | "export_reports";

/**
 * Who may do what in Connect Admin. Deny by default: an action not listed for a role is refused.
 * No action anywhere reads meeting media, messages, boards, files or submissions (ADM-AC-07).
 */
const MATRIX: Record<StaffRole, readonly StaffAction[]> = {
  owner: [
    "view_overview",
    "view_users",
    "view_user_detail",
    "view_analytics",
    "suspend_account",
    "force_sign_out",
    "mark_for_deletion",
    "view_security",
    "view_audit",
    "export_audit",
    "pull_brakes",
    "admit_people",
    "view_legal",
    "manage_staff",
    "handle_reports",
    "handle_feedback",
    "view_operations",
    "end_meeting",
    "resolve_alerts",
    "export_reports",
  ],
  administrator: [
    "view_overview",
    "view_users",
    "view_user_detail",
    "view_analytics",
    "suspend_account",
    "force_sign_out",
    "mark_for_deletion",
    "view_security",
    "view_audit",
    "pull_brakes",
    "view_legal",
    "handle_reports",
    "handle_feedback",
    "view_operations",
    "end_meeting",
    "resolve_alerts",
    "export_reports",
  ],
  support: ["view_users", "view_user_detail", "handle_feedback"],
  trust_safety: [
    "view_users",
    "view_user_detail",
    "suspend_account",
    "force_sign_out",
    "handle_reports",
  ],
  // Infrastructure only: no personal details beyond IDs, so no user directory.
  operations: [
    "view_overview",
    "view_security",
    "view_operations",
    "end_meeting",
    "resolve_alerts",
  ],
  auditor: [
    "view_overview",
    "view_analytics",
    "view_audit",
    "export_audit",
    "view_legal",
    "view_operations",
    "export_reports",
  ],
};

export function isStaffRole(value: string): value is StaffRole {
  return (STAFF_ROLES as readonly string[]).includes(value);
}

export function canStaff(role: string, action: StaffAction): Decision {
  if (!isStaffRole(role)) return deny("unknown_role");
  return MATRIX[role].includes(action) ? allow : deny("role_not_permitted");
}

/** Actions a role may take, for showing only the menu items that will work. */
export function staffActions(role: string): readonly StaffAction[] {
  return isStaffRole(role) ? MATRIX[role] : [];
}
