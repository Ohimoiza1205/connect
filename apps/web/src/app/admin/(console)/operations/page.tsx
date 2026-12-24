import type { Metadata } from "next";
import Link from "next/link";
import { resolveAlert } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { AdminIcon } from "@/components/admin/icons";
import {
  Empty,
  formatBytes,
  PageTitle,
  Section,
  Status,
  Table,
  When,
  type Tone,
} from "@/components/admin/ui";
import { USER_QUOTA_BYTES } from "@/server/classes/files";
import { requireStaff } from "@/server/admin/staff-auth";
import { allChecks, type CheckState } from "@/server/ops/health";
import { callMinutes } from "@/server/ops/call-minutes";
import { jobStatus } from "@/server/ops/jobs";
import { alertList, storageStats } from "@/server/ops/operations";
import { namesFor } from "@/server/admin/queries";
import { clearsItself } from "@/server/ops/rules";
import { problemText } from "@/lib/problem";
import { recentProblems } from "@/server/ops/problems";
import { recentErrors } from "@/server/ops/watch";
import { canStaff } from "@/server/policy/staff";

export const metadata: Metadata = { title: "Operations" };

const STATE: Record<CheckState, { label: string; tone: Tone }> = {
  ok: { label: "Working", tone: "ok" },
  down: { label: "Not answering", tone: "bad" },
  low: { label: "Running low", tone: "bad" },
  late: { label: "Late", tone: "bad" },
  not_configured: { label: "Not set up", tone: "off" },
};

const JOB_NAMES: Record<string, string> = {
  tick: "Every minute: reminders and account erasure",
  alerts: "Every 5 minutes: alerts",
  retention: "Every hour: deleting old data",
  access: "Every minute: check who is in calls",
  email: "Every minute: send waiting email",
  erasure: "Every minute: delete accounts that are due",
  call_minutes: "Every minute: add up video minutes",
  backup: "Every day: database backup (production server)",
  restore_check: "Every week: test restore of the backup",
  signup_digest: "Every day: sign-up summary",
};

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

function summaryText(summary: unknown): string {
  if (!summary || typeof summary !== "object") return "";
  return (
    Object.entries(summary as Record<string, unknown>)
      // A job that had nothing to do says so instead of listing zeros.
      .filter(([, v]) => (typeof v === "number" && v !== 0) || typeof v === "string")
      .map(([k, v]) => `${k.replace(/([A-Z])/g, " $1").toLowerCase()} ${v}`)
      .join(", ")
  );
}

/** Details for when something is wrong: closed while there is nothing to see. */
function Fold({
  title,
  about,
  open,
  children,
}: {
  title: string;
  about: string;
  open?: boolean;
  children: React.ReactNode;
}) {
  return (
    <details open={open} className="group mt-4 rounded-lg border border-border-subtle">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 hover:bg-surface [&::-webkit-details-marker]:hidden">
        <AdminIcon name="next" size={18} className="text-text-2 group-open:rotate-90" />
        <h2 className="text-[0.9375rem] font-semibold">{title}</h2>
        <span className="text-sm text-text-2">{about}</span>
      </summary>
      <div className="px-4 pt-1 pb-4">{children}</div>
    </details>
  );
}

export default async function OperationsPage() {
  const staff = await requireStaff("view_operations");
  const can = (a: Parameters<typeof canStaff>[1]) => canStaff(staff.role, a).allowed;
  const now = new Date();
  const [checks, jobs, alerts, errors, reports, storage, minutes] = await Promise.all([
    allChecks(now),
    jobStatus(now),
    alertList(),
    recentErrors("server", now),
    recentProblems(now),
    storageStats(),
    callMinutes(now),
  ]);
  const names = await namesFor(storage.top.map((t) => t.userId));
  const jobTrouble = jobs.latest.some(({ run }) => run && !run.ok) || checks.jobs.state !== "ok";
  const services = [
    checks.database,
    checks.media,
    checks.collab,
    checks.jobs,
    checks.email,
    checks.disk,
  ];

  return (
    <>
      <PageTitle title="Operations">
        Numbers only: nothing here shows what people say, draw or upload.
      </PageTitle>

      <Section title="Alerts">
        {alerts.open.length === 0 ? (
          <Empty>No open alerts.</Empty>
        ) : (
          <Table
            head={["Alert", "Level", "First seen", "Last seen", "Seen", ""]}
            label="Open alerts"
          >
            {alerts.open.map((a) => (
              <tr key={a.id}>
                <td className="font-medium">{a.message}</td>
                <td>
                  <Status tone={a.severity === "critical" ? "bad" : "warn"}>
                    {a.severity === "critical" ? "Critical" : "Warning"}
                  </Status>
                </td>
                <td>
                  <When date={a.firstAt} />
                </td>
                <td>
                  <When date={a.lastAt} />
                </td>
                <td className="tabular-nums">{a.count}</td>
                <td>
                  {clearsItself(a.key) ? (
                    <span className="text-text-2">Clears when it works again</span>
                  ) : can("resolve_alerts") ? (
                    <ActionForm
                      action={resolveAlert}
                      submitLabel="Mark as handled"
                      variant="secondary"
                      small
                    >
                      <input type="hidden" name="alertId" value={a.id} />
                    </ActionForm>
                  ) : null}
                </td>
              </tr>
            ))}
          </Table>
        )}
        <p className="mt-3 max-w-3xl text-sm text-text-2">
          Checked every 5 minutes, and a new alert is emailed to you once. When something stops
          working, the alert clears by itself once it works again. Signs of misuse, such as failed
          Admin sign-ins or a wave of new accounts or downloads, wait until you mark them as
          handled.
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
        <Table head={["Service", "State", "Details"]} label="Services">
          {services.map((c) => (
            <tr key={c.name}>
              <td className="font-medium">{c.label}</td>
              <td className="whitespace-nowrap">
                <Status tone={STATE[c.state].tone}>{STATE[c.state].label}</Status>
              </td>
              <td className="text-text-2">
                {c.name === "media" && checks.media.state === "ok"
                  ? `${plural(checks.media.rooms ?? 0, "room open", "rooms open")}. About ${minutes.used.toLocaleString("en-US")}${minutes.limit ? ` of ${minutes.limit.toLocaleString("en-US")}` : ""} video minutes used this month, by everyone together`
                  : c.name === "collab" && checks.collab.state === "ok"
                    ? `${plural(checks.collab.boards ?? 0, "board open", "boards open")}, ${plural(checks.collab.connections ?? 0, "connection", "connections")}${checks.collab.unsaved ? `, ${checks.collab.unsaved} not saved yet` : ""}`
                    : (c.detail ?? "")}
              </td>
            </tr>
          ))}
        </Table>
      </Section>

      <Section title="Pages that failed (24 hours)">
        {errors.length === 0 ? (
          <Empty>None.</Empty>
        ) : (
          <Table
            head={["Where", "Error", "Times", "Last", "Code on the person's screen"]}
            label="Pages that failed"
          >
            {errors.map((e) => (
              <tr key={`${e.route}-${e.kind}-${e.name}`}>
                <td className="font-mono text-xs break-all">{e.route}</td>
                <td>{e.name}</td>
                <td className="tabular-nums">{e._sum.count}</td>
                <td>
                  <When date={e._max.lastAt} />
                </td>
                <td className="font-mono text-xs">{e._max.digest ?? "None"}</td>
              </tr>
            ))}
          </Table>
        )}
      </Section>

      <Section title="Reported by browsers (24 hours)">
        <p className="mb-3 max-w-3xl text-sm text-text-2">
          Pages, calls and whiteboards that failed on the person&apos;s own device, where our server
          sees nothing. Anyone can send such a report, so one alone proves little.
        </p>
        {reports.length === 0 ? (
          <Empty>None.</Empty>
        ) : (
          <Table head={["Where", "What", "Times", "Last", "Place in our code"]} label="Reports">
            {reports.map((e) => (
              <tr key={`${e.route}-${e.name}`}>
                <td className="font-mono text-xs break-all">{e.route}</td>
                <td>{problemText(e.name)}</td>
                <td className="tabular-nums">{e._sum.count}</td>
                <td>
                  <When date={e._max.lastAt} />
                </td>
                <td className="font-mono text-xs break-all">
                  {e.at ?? "None"}
                  {e.code ? (
                    <details className="mt-1">
                      <summary>Show the code</summary>
                      <code>{e.code}</code>
                    </details>
                  ) : null}
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Section>

      <div className="mt-9" />
      <Fold title="Background jobs" about="What Connect does by itself." open={jobTrouble}>
        <Table head={["Job", "Last run", "Took", "Result"]} label="Background jobs">
          {jobs.latest.map(({ name, run }) => (
            <tr key={name}>
              <td>{JOB_NAMES[name] ?? name}</td>
              <td>
                <When date={run?.startedAt} />
              </td>
              <td className="tabular-nums">{run ? `${run.durationMs} ms` : ""}</td>
              <td className={run && !run.ok ? "text-danger" : "text-text-2"}>
                {run
                  ? run.ok
                    ? summaryText(run.summary) || "Nothing to do"
                    : (run.error ?? "Failed")
                  : ""}
              </td>
            </tr>
          ))}
        </Table>
      </Fold>

      <Fold
        title="Storage"
        about={`${formatBytes(storage.files.bytes + storage.boards.bytes + storage.versions.bytes)} in all.`}
      >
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
          <Empty>No uploads yet.</Empty>
        ) : (
          <Table head={["Account", "Files", "Size", "Of 500 MB quota"]} label="Largest uploaders">
            {storage.top.map((t) => (
              <tr key={t.userId}>
                <td>
                  {can("view_user_detail") ? (
                    <Link href={`/admin/users/${t.userId}`} className="underline">
                      {names.get(t.userId) || "No name yet"}
                    </Link>
                  ) : (
                    names.get(t.userId) || "No name yet"
                  )}
                </td>
                <td className="tabular-nums">{t.files}</td>
                <td className="tabular-nums">{formatBytes(t.bytes)}</td>
                <td className="tabular-nums">{Math.round((t.bytes / USER_QUOTA_BYTES) * 100)}%</td>
              </tr>
            ))}
          </Table>
        )}
      </Fold>
    </>
  );
}
