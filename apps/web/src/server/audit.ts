import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "./db";
import { clientIp, truncateIp } from "./ip";

export type AuditAction =
  | "account_created"
  | "signed_in"
  | "signed_out"
  | "session_revoked"
  | "onboarding_completed"
  | "under_minimum_age_stopped"
  | "guardian_requested"
  | "guardian_approved"
  | "guardian_declined"
  | "guardian_not_parent"
  | "guardian_withdrew"
  | "guardian_restored"
  | "profile_updated"
  | "photo_added"
  | "photo_removed"
  | "deletion_requested"
  | "deletion_cancelled"
  // Connect Admin (staff actions and staff security events)
  | "staff_invited"
  | "staff_invite_revoked"
  | "staff_joined"
  | "staff_signed_in"
  | "staff_sign_in_failed"
  | "staff_confirm_failed"
  | "staff_signed_out"
  | "staff_signed_out_others"
  | "staff_role_changed"
  | "staff_removed"
  | "staff_notifications_changed"
  | "admin_viewed_user"
  | "admin_viewed_people"
  | "admin_viewed_reports"
  | "admin_viewed_live"
  | "admin_viewed_calls"
  | "admin_viewed_feedback"
  | "admin_removed_photo"
  | "admin_allowed_photo"
  | "admin_answered_feedback"
  | "admin_closed_feedback"
  | "admin_reopened_feedback"
  | "admin_suspended_user"
  | "admin_reactivated_user"
  | "admin_signed_out_user"
  | "admin_marked_for_deletion"
  | "admin_cancelled_deletion"
  | "admin_closed_parent_page"
  | "admin_opened_parent_page"
  | "admin_replaced_parent"
  // Written by earlier versions; kept so old entries still read well.
  | "admin_flag_changed"
  | "admin_brake_on"
  | "admin_joining_invited"
  | "admin_joining_open"
  | "admin_people_invited"
  | "admin_person_uninvited"
  | "admin_brake_off"
  | "admin_decided_reports"
  | "admin_reopened_reports"
  | "admin_exported_audit"
  | "admin_access_denied"
  | "admin_ended_meeting"
  | "admin_resolved_alert"
  | "admin_reopened_alert"
  | "admin_exported_report"
  // Meetings (Phase 07). Titles and invitee addresses are never stored in the audit log.
  | "meeting_created"
  | "meeting_updated"
  | "meeting_cancelled"
  | "meeting_passcode_failed"
  | "meeting_moderated"
  // Whiteboards (Phase 09). Titles and drawings are never stored in the audit log.
  | "board_created"
  | "board_deleted"
  | "board_sharing_changed"
  | "board_version_restored"
  | "feedback_withdrawn"
  // Classes (Phase 11). Names, posts and files are never stored in the audit log.
  | "class_created"
  | "class_deleted"
  | "class_archived"
  | "class_restored"
  | "class_member_removed"
  | "class_ownership_transferred"
  | "class_invites_sent"
  | "file_uploaded"
  | "file_rejected"
  | "file_blocked"
  | "assignment_deleted"
  | "grades_exported"
  | "attendance_exported"
  | "calendar_feed_reset"
  | "user_blocked"
  | "user_reported"
  | "admin_closed_report"
  // Privacy (Phase 16)
  | "data_exported"
  | "account_erased"
  | "policies_accepted";

type AuditOptions = {
  actorKind?: "user" | "staff" | "system";
  actorId?: string | null;
  reason?: string | null;
  targetId?: string | null;
  headers?: Headers | null;
  ip?: string | null;
  meta?: Prisma.InputJsonValue;
};

/**
 * Record something staff are about to do, and stop them when it cannot be written down: no staff
 * action happens without an entry. Call it after the checks and before the change.
 */
export async function auditFirst(action: AuditAction, opts: AuditOptions): Promise<void> {
  const ip = opts.ip ?? (opts.headers ? clientIp(opts.headers) : null);
  await db().auditEvent.create({
    data: {
      action,
      actorKind: opts.actorKind ?? "user",
      actorId: opts.actorId ?? null,
      reason: opts.reason ?? null,
      targetId: opts.targetId ?? opts.actorId ?? null,
      ipPrefix: truncateIp(ip),
      userAgent: opts.headers?.get("user-agent")?.slice(0, 200) ?? null,
      meta: opts.meta,
    },
  });
}

/** Pages that refresh themselves would fill the log, so one entry covers this long. */
const VIEW_MINUTES = 15;

/**
 * Record that staff opened a page that shows people or what they reported. No entry, no page. What
 * was searched for is not kept: it can hold someone's name or address.
 */
export async function auditView(
  action:
    | "admin_viewed_people"
    | "admin_viewed_reports"
    | "admin_viewed_live"
    | "admin_viewed_calls"
    | "admin_viewed_feedback",
  staffId: string,
  headers: Headers,
): Promise<void> {
  const recent = await db().auditEvent.findFirst({
    where: {
      action,
      actorId: staffId,
      createdAt: { gte: new Date(Date.now() - VIEW_MINUTES * 60_000) },
    },
    select: { id: true },
  });
  if (recent) return;
  await auditFirst(action, { actorKind: "staff", actorId: staffId, headers });
}

/**
 * Record a security event (SEC-40). Stores no codes, tokens, message content or full IPs (SEC-41).
 * Failures are logged, never thrown, so auditing cannot block sign-in.
 */
export async function audit(action: AuditAction, opts: AuditOptions = {}): Promise<void> {
  try {
    await auditFirst(action, opts);
  } catch (error) {
    console.error("audit event could not be stored", action, error);
  }
}
