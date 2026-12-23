import type { ReactNode } from "react";

export function PageTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-8">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {children ? <p className="mt-1.5 max-w-2xl text-text-2">{children}</p> : null}
    </div>
  );
}

export function Stat({ label, value, note }: { label: string; value: ReactNode; note?: string }) {
  return (
    <div className="border-t border-border-subtle pt-3">
      <p className="text-sm text-text-2">{label}</p>
      <p className="mt-1 text-3xl font-semibold tabular-nums">{value}</p>
      {note ? <p className="mt-1 text-sm text-muted">{note}</p> : null}
    </div>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="mb-3 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

/** A table that scrolls sideways on small screens instead of widening the page. */
export function Table({
  head,
  children,
  label = "Table",
}: {
  head: string[];
  children: ReactNode;
  label?: string;
}) {
  // Focusable so keyboard users can scroll it sideways (WCAG 2.1.1).
  return (
    <div className="overflow-x-auto rounded-sm" tabIndex={0} role="region" aria-label={label}>
      <table className="w-full min-w-[36rem] text-left text-sm">
        <thead>
          <tr className="border-b border-border text-text-2">
            {head.map((h) => (
              <th key={h} scope="col" className="py-2 pr-4 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&_td]:py-2 [&_td]:pr-4 [&_td]:align-top [&_tr]:border-b [&_tr]:border-border-subtle">
          {children}
        </tbody>
      </table>
    </div>
  );
}

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "UTC",
});

/** Times in Admin are shown in UTC, labelled, so staff in different places read the same thing. */
export function When({ date }: { date: Date | null | undefined }) {
  if (!date) return <span className="text-muted">Never</span>;
  return <time dateTime={date.toISOString()}>{dateFormat.format(date)} UTC</time>;
}

const STATUS_LABEL: Record<string, string> = {
  active: "Active",
  pending_guardian: "Waiting for parent",
  suspended: "Paused",
};

export function statusLabel(status: string, deletionRequestedAt?: Date | null) {
  if (deletionRequestedAt) return "Deletion requested";
  return STATUS_LABEL[status] ?? status;
}

/** Plain-language names for audit actions. Unknown actions show their code. */
export const ACTION_LABEL: Record<string, string> = {
  account_created: "Account created",
  signed_in: "Signed in",
  signed_out: "Signed out",
  session_revoked: "Signed out a device",
  onboarding_completed: "Finished sign-up",
  under_minimum_age_stopped: "Stopped by the age gate (nothing kept)",
  guardian_requested: "Asked a parent",
  guardian_approved: "Parent approved",
  guardian_declined: "Parent declined",
  profile_updated: "Changed profile",
  deletion_requested: "Asked to delete account",
  deletion_cancelled: "Kept account",
  staff_invited: "Invited staff",
  staff_invite_revoked: "Cancelled a staff invitation",
  staff_joined: "Joined the team",
  staff_signed_in: "Staff signed in",
  staff_sign_in_failed: "Staff sign-in failed",
  staff_confirm_failed: "Wrong authenticator code in Admin",
  staff_signed_out: "Staff signed out",
  staff_role_changed: "Changed a staff role",
  staff_removed: "Removed staff",
  staff_notifications_changed: "Changed sign-up emails",
  admin_viewed_user: "Viewed an account",
  admin_suspended_user: "Paused an account",
  admin_reactivated_user: "Reactivated an account",
  admin_signed_out_user: "Signed an account out",
  admin_cancelled_deletion: "Deletion stopped",
  admin_marked_for_deletion: "Marked an account for deletion",
  admin_flag_changed: "Changed a feature flag",
  admin_exported_audit: "Exported the audit log",
  admin_access_denied: "Was refused access",
  admin_ended_meeting: "Ended a meeting",
  admin_resolved_alert: "Marked an alert as handled",
  admin_exported_report: "Downloaded a report",
  data_exported: "Downloaded their data",
  account_erased: "Account erased",
  policies_accepted: "Agreed to updated policies",
  user_blocked: "Blocked someone",
  user_reported: "Reported someone",
  admin_closed_report: "Closed a report",
  calendar_feed_reset: "Made a calendar address",
};

/** Sizes in binary units, one decimal under 10. */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let v = bytes / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v < 10 ? v.toFixed(1) : Math.round(v)} ${units[i]}`;
}
