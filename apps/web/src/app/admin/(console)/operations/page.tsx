import type { Metadata } from "next";
import Link from "next/link";
import { endMeetingAsStaff, resolveAlert } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { ReasonField } from "@/components/admin/fields";
import { formatBytes, PageTitle, Section, Stat, Table, When } from "@/components/admin/ui";
import { USER_QUOTA_BYTES } from "@/server/classes/files";
import { requireStaff } from "@/server/admin/staff-auth";
import { allChecks, type CheckState } from "@/server/ops/health";
import { jobStatus } from "@/server/ops/jobs";
import {
  alertList,
  classroomStats,
  liveMeetings,
  storageStats,
  usageStats,
} from "@/server/ops/operations";
import { canStaff } from "@/server/policy/staff";

export const metadata: Metadata = { title: "Operations" };

const STATE: Record<CheckState, { label: string; className: string }> = {
  ok: { label: "Working", className: "text-success" },
  down: { label: "Not answering", className: "font-medium text-danger" },
  late: { label: "Late", className: "font-medium text-danger" },
  not_configured: { label: "Not set up", className: "text-text-2" },
};

const JOB_NAMES: Record<string, string> = {
  tick: "Every minute: reminders and account erasure",
  alerts: "Every 5 minutes: alerts",
  retention: "Every hour: deleting old data",
  access: "Every minute: check who is in calls",
  email: "Every minute: send waiting email",
  erasure: "Every minute: delete accounts that are due",
  backup: "Every day: database backup (production server)",
  restore_check: "Every week: test restore of the backup",
  signup_digest: "Every day: sign-up summary",
};

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

function summaryText(summary: unknown): string {
  if (!summary || typeof summary !== "object") return "";
  return Object.entries(summary as Record<string, unknown>)
    .filter(([, v]) => typeof v === "number" || typeof v === "string")
    .map(([k, v]) => `${k.replace(/([A-Z])/g, " $1").toLowerCase()} ${v}`)
    .join(", ");
}

export default async function OperationsPage() {
  const staff = await requireStaff("view_operations");
  const can = (a: Parameters<typeof canStaff>[1]) => canStaff(staff.role, a).allowed;
  const now = new Date();
  const [checks, jobs, alerts, live, classes, usage, storage] = await Promise.all([
    allChecks(now),
    jobStatus(now),
    alertList(),
    liveMeetings(),
    classroomStats(now),
    usageStats(now),
    storageStats(),
  ]);
  const services = [checks.database, checks.media, checks.collab, checks.jobs, checks.email];

  return (
    <>
      <PageTitle title="Operations">
        Service health, background jobs, alerts, live meetings and storage. Numbers and ids only:
        nothing here shows what people say, draw or upload.
      </PageTitle>

      <div className="grid grid-cols-2 gap-6 lg:grid-cols-4">
        <Stat label="Open alerts" value={alerts.open.length} />
        <Stat
          label="Live meetings"
          value={live === null ? "Unknown" : live.length}
          note={live === null ? "Video calls are not set up or not answering" : undefined}
        />
        <Stat
          label="People in calls"
          value={live === null ? "Unknown" : live.reduce((n, m) => n + m.participants, 0)}
        />
        <Stat label="Job failures (24 hours)" value={jobs.failures} />
      </div>

      <Section title="Alerts">
        {alerts.open.length === 0 ? (
          <p className="text-sm text-text-2">No open alerts.</p>
        ) : (
          <Table
            head={["Alert", "Level", "First seen", "Last seen", "Seen", ""]}
            label="Open alerts"
          >
            {alerts.open.map((a) => (
              <tr key={a.id}>
                <td>{a.message}</td>
                <td className={a.severity === "critical" ? "font-medium text-danger" : ""}>
                  {a.severity === "critical" ? "Critical" : "Warning"}
                </td>
                <td>
                  <When date={a.firstAt} />
                </td>
                <td>
                  <When date={a.lastAt} />
                </td>
                <td className="tabular-nums">{a.count}</td>
                <td>
                  {can("resolve_alerts") ? (
                    <ActionForm
                      action={resolveAlert}
                      submitLabel="Mark as handled"
                      variant="secondary"
                    >
                      <input type="hidden" name="alertId" value={a.id} />
                    </ActionForm>
                  ) : null}
                </td>
              </tr>
            ))}
          </Table>
        )}
        <p className="mt-3 max-w-2xl text-sm text-muted">
          Checked every 5 minutes: 5 failed Admin sign-ins in 15 minutes, an Admin sign-in from a
          new network, 20 data downloads in an hour, 200 new accounts in an hour, 3 failed job runs
          in an hour, and video calls or whiteboards not answering. New alerts are emailed to the
          owner once.
        </p>
        {alerts.resolved.length > 0 ? (
          <details className="mt-4 text-sm">
            <summary className="cursor-pointer text-text-2">Recently handled</summary>
            <ul className="mt-2 space-y-1">
              {alerts.resolved.map((a) => (
                <li key={a.id}>
                  {a.message}{" "}
                  <span className="text-text-2">
                    (handled <When date={a.resolvedAt} />
                    {a.resolvedBy === "system" ? ", cleared by itself" : ""})
                  </span>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </Section>

      <Section title="Services">
        <Table head={["Service", "State", "Response", "Details"]} label="Services">
          {services.map((c) => (
            <tr key={c.name}>
              <td>{c.label}</td>
              <td className={STATE[c.state].className}>{STATE[c.state].label}</td>
              <td className="tabular-nums">{c.ms === undefined ? "" : `${c.ms} ms`}</td>
              <td className="text-text-2">
                {c.name === "media" && checks.media.state === "ok"
                  ? plural(checks.media.rooms ?? 0, "room open", "rooms open")
                  : c.name === "collab" && checks.collab.state === "ok"
                    ? `${plural(checks.collab.boards ?? 0, "board open", "boards open")}, ${plural(checks.collab.connections ?? 0, "connection", "connections")}`
                    : (c.detail ?? "")}
              </td>
            </tr>
          ))}
        </Table>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          CPU, memory and bandwidth come from the hosting provider once Connect is online. Uptime
          monitors can watch <code className="font-mono">/api/health/ready</code>.
        </p>
      </Section>

      <Section title="Background jobs">
        <Table head={["Job", "Last run", "Took", "Result"]} label="Background jobs">
          {jobs.latest.map(({ name, run }) => (
            <tr key={name}>
              <td>{JOB_NAMES[name] ?? name}</td>
              <td>
                <When date={run?.startedAt} />
              </td>
              <td className="tabular-nums">{run ? `${run.durationMs} ms` : ""}</td>
              <td className={run && !run.ok ? "text-danger" : "text-text-2"}>
                {run ? (run.ok ? summaryText(run.summary) || "Done" : (run.error ?? "Failed")) : ""}
              </td>
            </tr>
          ))}
        </Table>
      </Section>

      <Section title="Live meetings">
        {live === null ? (
          <p className="text-sm text-text-2">
            The video call server is not set up or did not answer, so live meetings are unknown.
          </p>
        ) : live.length === 0 ? (
          <p className="text-sm text-text-2">No one is in a meeting right now.</p>
        ) : (
          <Table
            head={["Meeting", "Host", "People", "Rooms", "Started", "Recording", ""]}
            label="Live meetings"
          >
            {live.map((m) => (
              <tr key={m.id}>
                <td className="font-mono text-xs">
                  {m.code}
                  <span className="block font-sans text-text-2">
                    {m.kind === "call"
                      ? "Direct call"
                      : m.kind === "class"
                        ? "Class meeting"
                        : "Meeting"}
                  </span>
                </td>
                <td>
                  {can("view_user_detail") ? (
                    <Link href={`/admin/users/${m.hostId}`} className="underline">
                      {m.hostName}
                    </Link>
                  ) : (
                    <span className="font-mono text-xs">{m.hostId}</span>
                  )}
                </td>
                <td className="tabular-nums">{m.participants}</td>
                <td className="tabular-nums">{m.rooms}</td>
                <td>
                  <When date={m.startedAt} />
                </td>
                <td>{m.recording ? "Yes" : "No"}</td>
                <td>
                  {can("end_meeting") ? (
                    <details>
                      <summary className="cursor-pointer text-danger">End meeting</summary>
                      <ActionForm
                        action={endMeetingAsStaff}
                        submitLabel="End for everyone"
                        variant="danger"
                        className="mt-3 w-72 space-y-3"
                      >
                        <input type="hidden" name="meetingId" value={m.id} />
                        <ReasonField id={`reason-end-${m.id}`} />
                      </ActionForm>
                    </details>
                  ) : null}
                </td>
              </tr>
            ))}
          </Table>
        )}
        <p className="mt-3 max-w-2xl text-sm text-muted">
          Ending a meeting is for emergencies such as abuse in progress. Everyone leaves every room,
          the reason is saved in the audit log, and staff never join or see the call.
        </p>
      </Section>

      <Section title="Use in the last 30 days">
        <div className="grid grid-cols-2 gap-6 lg:grid-cols-4">
          <Stat label="Meetings created" value={usage.meetings} />
          <Stat label="Boards created" value={usage.boards} />
          <Stat label="Messages sent" value={usage.messages} />
          <Stat
            label="Recordings started"
            value={usage.recordings}
            note="Saved on hosts' computers"
          />
        </div>
      </Section>

      <Section title="Classes">
        <div className="grid grid-cols-2 gap-6 lg:grid-cols-4">
          <Stat
            label="Active classes"
            value={classes.classes}
            note={`${classes.archived} archived`}
          />
          <Stat label="New classes (30 days)" value={classes.newClasses} />
          <Stat label="Teachers" value={classes.teachers} />
          <Stat label="Students" value={classes.students} />
          <Stat label="Assignments" value={classes.assignments} />
          <Stat
            label="Work turned in"
            value={classes.turnedIn}
            note={`of ${classes.submissions} started`}
          />
        </div>
      </Section>

      <Section title="Storage">
        <Table head={["Kind", "Items", "Size"]} label="Storage by kind">
          <tr>
            <td>Uploaded files</td>
            <td className="tabular-nums">{storage.files.count}</td>
            <td className="tabular-nums">{formatBytes(storage.files.bytes)}</td>
          </tr>
          <tr>
            <td>Whiteboards</td>
            <td className="tabular-nums">{storage.boards.count}</td>
            <td className="tabular-nums">{formatBytes(storage.boards.bytes)}</td>
          </tr>
          <tr>
            <td>Whiteboard versions</td>
            <td className="tabular-nums">{storage.versions.count}</td>
            <td className="tabular-nums">{formatBytes(storage.versions.bytes)}</td>
          </tr>
          <tr>
            <td>Recordings</td>
            <td className="tabular-nums">0</td>
            <td className="text-text-2">Not stored by Connect</td>
          </tr>
        </Table>
        <h3 className="mt-6 mb-2 font-medium">Most uploaded files</h3>
        {storage.top.length === 0 ? (
          <p className="text-sm text-text-2">No uploads yet.</p>
        ) : (
          <Table head={["Account", "Files", "Size", "Of 500 MB quota"]} label="Largest uploaders">
            {storage.top.map((t) => (
              <tr key={t.userId}>
                <td className="font-mono text-xs">
                  {can("view_user_detail") ? (
                    <Link href={`/admin/users/${t.userId}`} className="underline">
                      {t.userId}
                    </Link>
                  ) : (
                    t.userId
                  )}
                </td>
                <td className="tabular-nums">{t.files}</td>
                <td className="tabular-nums">{formatBytes(t.bytes)}</td>
                <td className="tabular-nums">{Math.round((t.bytes / USER_QUOTA_BYTES) * 100)}%</td>
              </tr>
            ))}
          </Table>
        )}
      </Section>

      <Section title="Costs">
        <p className="max-w-2xl text-sm text-text-2">
          Not connected. Connect is not hosted yet, so there are no bills to read. Once hosting is
          chosen, spending per service will come from each provider&apos;s billing export.
        </p>
      </Section>

      {can("export_reports") ? (
        <Section title="Reports">
          <p className="mb-3 max-w-2xl text-sm text-text-2">
            Daily counts for the last 90 days: new accounts, finished sign-ups, meetings, boards,
            classes, data downloads, erasures and people who signed in. No names or emails.
            Downloads are logged.
          </p>
          <a
            href="/admin/operations/usage-report"
            className="inline-flex h-10 items-center rounded-[10px] border border-border-strong px-4 text-sm font-medium hover:bg-surface"
          >
            Download usage report (CSV)
          </a>
        </Section>
      ) : null}
    </>
  );
}
