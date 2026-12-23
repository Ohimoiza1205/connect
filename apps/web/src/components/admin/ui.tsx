import Link from "next/link";
import { Children, cloneElement, isValidElement, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { AuditAction } from "@/server/audit";

export { When } from "./when";

export function PageTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-8">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {children ? <p className="mt-1.5 max-w-2xl text-text-2">{children}</p> : null}
    </div>
  );
}

export function Section({
  title,
  id,
  children,
}: {
  title: string;
  id?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="mt-10 scroll-mt-6">
      <h2 className="mb-3 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

/** What stands where a list would be, when there is nothing in it. */
export function Empty({ children }: { children: ReactNode }) {
  return <p className="max-w-prose border-t border-border-subtle py-6 text-text-2">{children}</p>;
}

type CellProps = { children?: ReactNode; className?: string; "data-label"?: string; role?: string };

/** Give each cell the name of its column, which a phone shows in front of it. */
function labelRows(rows: ReactNode, head: string[]): ReactNode {
  return Children.map(rows, (row) => {
    if (!isValidElement<{ children?: ReactNode; role?: string }>(row)) return row;
    let i = -1;
    return cloneElement(row, {
      role: "row",
      children: Children.map(row.props.children, (cell) => {
        if (!isValidElement<CellProps>(cell)) return cell;
        i++;
        return cloneElement(cell, { role: "cell", "data-label": head[i] ?? "" });
      }),
    });
  });
}

/**
 * A table on wide screens. On a phone each row becomes a block with its column names in front, so
 * nothing has to be scrolled sideways. The roles keep it a table for screen readers either way.
 */
export function Table({
  head,
  children,
  label = "Table",
  compact = false,
}: {
  head: string[];
  children: ReactNode;
  label?: string;
  /** For long lists: on a phone the third cell and those after it share one line. */
  compact?: boolean;
}) {
  return (
    <div role="region" aria-label={label}>
      <table role="table" className="w-full text-left text-sm max-md:block">
        <thead role="rowgroup" className="max-md:sr-only">
          <tr role="row" className="border-b border-border text-text-2">
            {head.map((h, i) => (
              <th key={i} role="columnheader" scope="col" className="py-2 pr-4 font-medium">
                {h || <span className="sr-only">Action</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody
          role="rowgroup"
          className={cn(
            compact &&
              "max-md:[&>tr>td:nth-child(n+3)]:mr-3 max-md:[&>tr>td:nth-child(n+3)]:inline-block max-md:[&>tr>td:nth-child(3)]:before:hidden max-md:[&>tr>td:nth-child(2)]:before:hidden",
            "max-md:block max-md:border-t max-md:border-border-subtle [&>tr]:border-b [&>tr]:border-border-subtle max-md:[&>tr]:block max-md:[&>tr]:py-3 [&>tr>td]:pr-4 [&>tr>td]:align-top md:[&>tr>td]:py-2.5 max-md:[&>tr>td]:block max-md:[&>tr>td]:py-0.5 max-md:[&>tr>td]:pr-0 max-md:[&>tr>td:empty]:hidden max-md:[&>tr>td:first-child]:text-base max-md:[&>tr>td:not(:first-child)]:before:mr-2 max-md:[&>tr>td:not(:first-child)]:before:text-muted max-md:[&>tr>td:not(:first-child)]:before:content-[attr(data-label)]",
          )}
        >
          {labelRows(children, head)}
        </tbody>
      </table>
    </div>
  );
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

/**
 * Plain-language names for audit actions, written to follow a name: "Ana paused an account". The
 * type makes a new action without a name a build error.
 */
const LABELS: Record<AuditAction, string> = {
  account_created: "Account created",
  signed_in: "Signed in",
  signed_out: "Signed out",
  session_revoked: "Signed out a device",
  onboarding_completed: "Finished sign-up",
  under_minimum_age_stopped: "Stopped by the age gate (nothing kept)",
  guardian_requested: "Asked a parent",
  guardian_approved: "Parent approved",
  guardian_declined: "Parent declined",
  guardian_not_parent: "Was not the child's parent",
  guardian_withdrew: "Parent took back permission",
  guardian_restored: "Parent gave permission again",
  admin_closed_parent_page: "Closed the parent page of an account",
  admin_replaced_parent: "Put a parent aside and asked for another",
  admin_opened_parent_page: "Opened the parent page of an account",
  profile_updated: "Changed profile",
  deletion_requested: "Asked to delete account",
  deletion_cancelled: "Kept account",
  staff_invited: "Invited staff",
  staff_invite_revoked: "Cancelled a staff invitation",
  staff_joined: "Joined the team",
  staff_signed_in: "Signed in to Admin",
  staff_sign_in_failed: "Failed to sign in to Admin",
  staff_confirm_failed: "Wrong authenticator code in Admin",
  staff_signed_out: "Signed out of Admin",
  staff_signed_out_others: "Signed out other devices",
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
  admin_reopened_alert: "Put an alert back on the list",
  admin_exported_report: "Downloaded a report",
  data_exported: "Downloaded their data",
  account_erased: "Account erased",
  policies_accepted: "Agreed to updated policies",
  user_blocked: "Blocked someone",
  user_reported: "Reported someone",
  admin_closed_report: "Closed a report",
  calendar_feed_reset: "Made a calendar address",
  admin_viewed_people: "Looked at the list of people",
  admin_viewed_reports: "Read the reports",
  admin_viewed_live: "Looked at live calls",
  admin_brake_on: "Paused a feature",
  admin_joining_invited: "Let only invited people make an account",
  admin_joining_open: "Let anyone make an account",
  admin_people_invited: "Invited people to make an account",
  admin_person_uninvited: "Took an address off the invited list",
  admin_brake_off: "Resumed a feature",
  admin_decided_reports: "Decided reports",
  admin_reopened_reports: "Opened reports again",
  meeting_created: "Made a meeting",
  meeting_updated: "Changed a meeting",
  meeting_cancelled: "Cancelled a meeting",
  meeting_passcode_failed: "Wrong meeting passcode",
  meeting_moderated: "Used host controls in a meeting",
  board_created: "Made a whiteboard",
  board_deleted: "Deleted a whiteboard",
  board_sharing_changed: "Changed who can open a whiteboard",
  board_version_restored: "Restored a whiteboard version",
  feedback_withdrawn: "Took back words of an earlier grade",
  class_created: "Made a class",
  class_deleted: "Deleted a class",
  class_archived: "Archived a class",
  class_restored: "Restored a class",
  class_member_removed: "Removed someone from a class",
  class_ownership_transferred: "Handed a class to someone else",
  class_invites_sent: "Sent class invitations",
  file_uploaded: "Uploaded a file",
  file_rejected: "File refused",
  assignment_deleted: "Deleted an assignment",
  grades_exported: "Downloaded grades",
};
export const ACTION_LABEL: Record<string, string> = LABELS;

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

const grouped = new Intl.NumberFormat("en-US");
/** 20,028 instead of 20028. */
export const count = (n: number) => grouped.format(n);

export function Pages({
  page,
  pages,
  link,
  words = ["Newer", "Older"],
}: {
  page: number;
  pages: number;
  link: (page: number) => string;
  /** What the page before and the page after are called. */
  words?: readonly [string, string];
}) {
  if (pages <= 1) return null;
  const step = "inline-flex h-10 items-center rounded-md border border-border-strong px-4";
  return (
    <nav aria-label="Pages" className="mt-6 flex items-center gap-4 text-sm">
      {page > 1 ? (
        <Link href={link(page - 1)} className={step}>
          {words[0]}
        </Link>
      ) : null}
      <span className="text-text-2 tabular-nums">
        Page {page} of {count(pages)}
      </span>
      {page < pages ? (
        <Link href={link(page + 1)} className={step}>
          {words[1]}
        </Link>
      ) : null}
    </nav>
  );
}
