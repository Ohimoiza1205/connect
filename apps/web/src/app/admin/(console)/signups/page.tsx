import type { Metadata } from "next";
import { count, PageTitle, Section, Table } from "@/components/admin/ui";
import { signupAnalytics } from "@/server/admin/queries";
import { requireStaff } from "@/server/admin/staff-auth";
import { classroomStats, usageStats } from "@/server/ops/operations";
import { canStaff } from "@/server/policy/staff";

export const metadata: Metadata = { title: "Usage" };

const pct = (part: number, whole: number) =>
  whole ? `${Math.round((part / whole) * 100)}%` : "No data";
const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

export default async function SignupsPage() {
  const staff = await requireStaff("view_analytics");
  const [a, usage, classes] = await Promise.all([
    signupAnalytics(),
    usageStats(),
    classroomStats(),
  ]);
  const max = Math.max(1, ...a.perDay.map((d) => d.count));
  const last30 = a.perDay.reduce((sum, d) => sum + d.count, 0);
  return (
    <>
      <PageTitle title="Usage">
        How many people come, and what they do here. Counts only. Connect does not track where
        people came from.
      </PageTitle>
      <Section title="From sign-up to first use">
        <Table head={["Step", "People", "Of all accounts"]} label="From sign-up to first use">
          {[
            ["Made an account", a.total],
            ["Finished sign-up", a.onboarded],
            ["Hosted a meeting, joined a class or made a board", a.firstUse],
          ].map(([step, n]) => (
            <tr key={step}>
              <td>{step}</td>
              <td className="tabular-nums">{count(Number(n))}</td>
              <td className="tabular-nums">{pct(Number(n), a.total)}</td>
            </tr>
          ))}
        </Table>
        <p className="mt-3 text-sm text-text-2">
          {count(a.google)} of {count(a.total)} sign in with Google, the others with an emailed
          code.
        </p>
      </Section>
      <Section title="What people made">
        <Table head={["Kind", "Last 30 days"]} label="What people made">
          <tr>
            <td>Meetings</td>
            <td className="tabular-nums">{count(usage.meetings)}</td>
          </tr>
          <tr>
            <td>Whiteboards</td>
            <td className="tabular-nums">{count(usage.boards)}</td>
          </tr>
          <tr>
            <td>Messages</td>
            <td className="tabular-nums">{count(usage.messages)}</td>
          </tr>
          <tr>
            <td>Recordings, kept on the host&apos;s computer</td>
            <td className="tabular-nums">{count(usage.recordings)}</td>
          </tr>
          <tr>
            <td>Classes</td>
            <td className="tabular-nums">{count(classes.newClasses)}</td>
          </tr>
        </Table>
        <p className="mt-3 text-sm text-text-2">
          {count(classes.classes)} classes are active and {count(classes.archived)} archived.{" "}
          {count(classes.teachers)} teachers and {count(classes.students)} students share{" "}
          {count(classes.assignments)} assignments. {count(classes.turnedIn)} of{" "}
          {count(classes.submissions)} started pieces of work were turned in.
        </p>
      </Section>
      <Section title={`New accounts per day (${count(last30)} in 30 days, UTC)`}>
        <ol className="space-y-1" aria-label="Accounts created per day, oldest first">
          {a.perDay.map((d) => (
            <li
              key={d.day}
              className="grid grid-cols-[4.5rem_minmax(0,1fr)_3rem] items-center gap-3 text-sm"
            >
              <span className="text-text-2">{day.format(new Date(`${d.day}T00:00:00Z`))}</span>
              <span className="h-3 rounded-sm bg-surface">
                <span
                  className="block h-3 rounded-sm bg-accent"
                  style={{ width: `${(d.count / max) * 100}%` }}
                />
              </span>
              <span className="text-right tabular-nums">{count(d.count)}</span>
            </li>
          ))}
        </ol>
      </Section>
      {canStaff(staff.role, "export_reports").allowed ? (
        <Section title="Take the numbers with you">
          <p className="mb-3 max-w-prose text-sm text-text-2">
            Daily counts for the last 90 days, without names or emails. Downloads are logged.
          </p>
          <a
            href="/admin/operations/usage-report"
            className="inline-flex h-10 items-center rounded-md border border-border-strong px-4 text-sm font-medium hover:bg-surface"
          >
            Download as CSV
          </a>
        </Section>
      ) : null}
    </>
  );
}
