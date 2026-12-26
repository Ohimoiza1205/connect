import Link from "next/link";
import { Children, cloneElement, isValidElement, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { AuditAction } from "@/server/audit";
import { AdminIcon } from "./icons";

export { When } from "./when";

/** The top of a page: its name, one line about it if it needs one, and what can be done here. */
export function PageTitle({
  title,
  children,
  actions,
}: {
  title: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {children ? <p className="mt-1 max-w-3xl text-text-2">{children}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-3">{actions}</div> : null}
    </div>
  );
}

export function Section({
  title,
  id,
  aside,
  children,
  className,
}: {
  title: string;
  id?: string;
  /** Beside the heading: a link to more, or one short fact. */
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section id={id} className={cn("mt-9 min-w-0 scroll-mt-20", className)}>
      <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 className="text-[1.0625rem] font-semibold">{title}</h2>
        {aside ? <div className="text-sm text-text-2">{aside}</div> : null}
      </div>
      {children}
    </section>
  );
}

/** What stands where a list would be, when there is nothing in it. */
export function Empty({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-lg border border-border-subtle px-4 py-4 text-sm text-text-2">
      {children}
    </p>
  );
}

const TONES = {
  ok: { icon: "check", colour: "text-success" },
  bad: { icon: "urgent", colour: "text-danger" },
  warn: { icon: "notice", colour: "text-warning" },
  off: { icon: "unknown", colour: "text-muted" },
  paused: { icon: "pause", colour: "text-danger" },
  info: { icon: "notice", colour: "text-text-2" },
} as const;
export type Tone = keyof typeof TONES;

/** A state in a word, with its own shape as well as its colour. */
export function Status({ tone, children }: { tone: Tone; children: ReactNode }) {
  const t = TONES[tone];
  return (
    <span className="inline-flex items-start gap-1.5 align-middle">
      <AdminIcon name={t.icon} size={18} className={cn("mt-px shrink-0", t.colour)} />
      <span>{children}</span>
    </span>
  );
}

/** Something to know before reading on. */
export function Notice({
  tone = "warn",
  role,
  children,
}: {
  tone?: Tone;
  role?: string;
  children: ReactNode;
}) {
  return (
    <div
      role={role}
      className={cn(
        "mb-6 flex items-start gap-3 rounded-lg px-4 py-3",
        tone === "bad" ? "bg-danger-subtle" : tone === "warn" ? "bg-warning-subtle" : "bg-surface",
      )}
    >
      <AdminIcon name={TONES[tone].icon} className={cn("mt-0.5 shrink-0", TONES[tone].colour)} />
      <p className="min-w-0">{children}</p>
    </div>
  );
}

/** Views of one list. */
export function Tabs({
  label,
  tabs,
}: {
  label: string;
  tabs: { href: string; label: string; on: boolean; count?: number }[];
}) {
  return (
    <nav
      aria-label={label}
      className="mb-5 flex flex-wrap gap-x-6 border-b border-border-subtle text-[0.9375rem]"
    >
      {tabs.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={t.on ? "page" : undefined}
          className={cn(
            "-mb-px inline-flex h-11 items-center border-b-2 font-medium",
            t.on
              ? "border-accent text-accent-hover"
              : "border-transparent text-text-2 hover:text-text",
          )}
        >
          {t.label}
          {t.count ? <span className="ml-1.5 tabular-nums">({t.count})</span> : null}
        </Link>
      ))}
    </nav>
  );
}

/** A record: each fact with its name in front, two columns when there is room. */
export function Facts({ children }: { children: ReactNode }) {
  return (
    <dl className="overflow-hidden rounded-lg border border-border-subtle text-sm [&>div]:border-border-subtle [&>div:not(:first-child)]:border-t">
      {children}
    </dl>
  );
}

export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[9rem_minmax(0,1fr)] gap-3 px-4 py-2.5">
      <dt className="text-text-2">{label}</dt>
      <dd className="break-words">{children}</dd>
    </div>
  );
}

/** One thing that can be changed: what it is on the left, the control on the right. */
export const SETTING_ROW =
  "grid items-start gap-x-10 gap-y-4 px-5 py-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]";
export const FRAME =
  "rounded-lg border border-border-subtle [&>*]:border-border-subtle [&>*:not(:first-child)]:border-t";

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
  hideBelowXl,
}: {
  head: string[];
  children: ReactNode;
  label?: string;
  /** For long lists: on a phone the third cell and those after it share one line. */
  compact?: boolean;
  /** A column that its own cells leave out while there is little room. */
  hideBelowXl?: number;
}) {
  return (
    <div
      role="region"
      aria-label={label}
      className="overflow-x-auto rounded-lg border border-border-subtle"
    >
      <table role="table" className="w-full text-left text-sm max-md:block">
        <thead role="rowgroup" className="max-md:sr-only">
          <tr role="row" className="border-b border-border-subtle bg-surface text-text-2">
            {head.map((h, i) => (
              <th
                key={i}
                role="columnheader"
                scope="col"
                className={cn(
                  "h-10 px-4 font-medium whitespace-nowrap",
                  i === hideBelowXl && "max-xl:hidden",
                )}
              >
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
            "max-md:block [&>tr]:border-border-subtle [&>tr:not(:last-child)]:border-b md:[&>tr:hover]:bg-surface/60 max-md:[&>tr]:block max-md:[&>tr]:px-4 max-md:[&>tr]:py-3 md:[&>tr>td]:h-12 md:[&>tr>td]:px-4 md:[&>tr>td]:py-2 max-md:[&>tr>td]:block max-md:[&>tr>td]:py-0.5 max-md:[&>tr>td:empty]:hidden max-md:[&>tr>td:first-child]:text-base max-md:[&>tr>td:not(:first-child)]:before:mr-2 max-md:[&>tr>td:not(:first-child)]:before:text-muted max-md:[&>tr>td:not(:first-child)]:before:content-[attr(data-label)] max-md:[&>tr>td[data-label='']]:before:hidden",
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

export function AccountStatus({
  status,
  deletionRequestedAt,
  children,
}: {
  status: string;
  deletionRequestedAt?: Date | null;
  children?: ReactNode;
}) {
  const tone: Tone = deletionRequestedAt
    ? "off"
    : status === "active"
      ? "ok"
      : status === "suspended"
        ? "paused"
        : "warn";
  return (
    <Status tone={tone}>
      {statusLabel(status, deletionRequestedAt)}
      {children}
    </Status>
  );
}

/** A link that is a button beside other buttons. */
export const LINK_BUTTON =
  "inline-flex min-h-9 items-center justify-center rounded-md border border-border-strong bg-raised px-3.5 text-sm font-medium whitespace-nowrap hover:bg-surface max-md:min-h-11";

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
  admin_viewed_calls: "Looked at the history of calls",
  admin_viewed_feedback: "Read the feedback",
  photo_added: "Added a photo",
  photo_removed: "Removed their photo",
  admin_removed_photo: "Removed a photo",
  admin_allowed_photo: "Allowed photos again",
  admin_answered_feedback: "Answered feedback",
  admin_closed_feedback: "Put feedback aside",
  admin_reopened_feedback: "Opened feedback again",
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
  file_blocked: "File blocked by the virus scan",
  assignment_deleted: "Deleted an assignment",
  grades_exported: "Downloaded grades",
  attendance_exported: "Downloaded attendance",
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
