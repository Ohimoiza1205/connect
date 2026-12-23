import type { Metadata } from "next";
import { DayBars } from "@/components/admin/day-bars";
import { AdminIcon } from "@/components/admin/icons";
import { count, Empty, LINK_BUTTON, PageTitle, Section, Table } from "@/components/admin/ui";
import { signupAnalytics } from "@/server/admin/queries";
import { requireStaff } from "@/server/admin/staff-auth";
import { classroomStats, usageStats } from "@/server/ops/operations";
import { perDay } from "@/server/ops/watch";
import { canStaff } from "@/server/policy/staff";

export const metadata: Metadata = { title: "Usage" };

/** A share means nothing while there are only a few. */
const SHARE_FROM = 20;
const share = (part: number, whole: number) =>
  whole < SHARE_FROM ? "" : `${Math.round((part / whole) * 100)}%`;

/** Up, down or the same, in numbers of things and never in percent: small numbers jump about. */
function change(now: number, before: number): string {
  if (now === before) return now === 0 ? "" : "The same";
  return now > before ? `${count(now - before)} more` : `${count(before - now)} fewer`;
}

export default async function SignupsPage() {
  const staff = await requireStaff("view_analytics");
  const [a, { last, before }, classes, days] = await Promise.all([
    signupAnalytics(),
    usageStats(),
    classroomStats(),
    perDay(),
  ]);
  const rows = [
    ["New accounts", "people"],
    ["Meetings", "meetings"],
    ["Whiteboards", "boards"],
    ["Classes", "classes"],
    ["Messages", "messages"],
    ["Recordings, kept on the host's computer", "recordings"],
  ] as const;
  const quiet = Object.values(last).every((n) => n === 0);
  return (
    <>
      <PageTitle
        title="Usage"
        actions={
          canStaff(staff.role, "export_reports").allowed ? (
            <a
              href="/admin/operations/usage-report"
              download
              title="Daily counts for the last 90 days, without names or emails. Downloads are logged."
              className={`${LINK_BUTTON} gap-2`}
            >
              <AdminIcon name="download" size={18} />
              Download as CSV
            </a>
          ) : null
        }
      >
        Counts only. Connect follows nobody around, so it cannot say how many come back.
      </PageTitle>
      <div className="grid gap-4 lg:grid-cols-2">
        <DayBars title="New accounts" days={days.people} />
        <DayBars title="Meetings created" days={days.meetings} />
      </div>
      <p className="mt-2 text-sm text-text-2">Days run from midnight to midnight UTC.</p>
      <div className="grid gap-x-8 xl:grid-cols-2">
        <Section title="The last 30 days">
          {quiet ? <p className="mb-3 text-text-2">Nothing was made in the last 30 days.</p> : null}
          <Table
            head={["New", "Last 30 days", "The 30 before", "Change"]}
            label="What was made in the last 30 days"
          >
            {rows.map(([label, key]) => (
              <tr key={key}>
                <td>{label}</td>
                <td className="font-medium tabular-nums">{count(last[key])}</td>
                <td className="tabular-nums">{count(before[key])}</td>
                <td className="whitespace-nowrap text-text-2 tabular-nums">
                  {change(last[key], before[key])}
                </td>
              </tr>
            ))}
          </Table>
        </Section>
        <Section title="Do new people get started?">
          <Table head={["Step", "People", "Of all accounts"]} label="From sign-up to first use">
            {[
              ["Made an account", a.total],
              ["Finished sign-up", a.onboarded],
              ["Hosted a meeting, joined a class or made a board", a.firstUse],
            ].map(([step, n]) => (
              <tr key={step}>
                <td>{step}</td>
                <td className="tabular-nums">{count(Number(n))}</td>
                <td className="tabular-nums">{share(Number(n), a.total)}</td>
              </tr>
            ))}
          </Table>
          <p className="mt-3 max-w-prose text-sm text-text-2">
            {count(a.google)} of {count(a.total)} sign in with Google, the others with an emailed
            code.
          </p>
        </Section>
      </div>
      <Section title="Classes now">
        {classes.classes === 0 && classes.archived === 0 ? (
          <Empty>There are no classes yet.</Empty>
        ) : (
          <Table
            head={["Active", "Archived", "Teachers", "Students", "Assignments", "Work handed in"]}
            label="Classes now"
          >
            <tr>
              <td className="tabular-nums">{count(classes.classes)}</td>
              <td className="tabular-nums">{count(classes.archived)}</td>
              <td className="tabular-nums">{count(classes.teachers)}</td>
              <td className="tabular-nums">{count(classes.students)}</td>
              <td className="tabular-nums">{count(classes.assignments)}</td>
              <td className="tabular-nums">
                {count(classes.turnedIn)} of {count(classes.submissions)} started
              </td>
            </tr>
          </Table>
        )}
      </Section>
    </>
  );
}
