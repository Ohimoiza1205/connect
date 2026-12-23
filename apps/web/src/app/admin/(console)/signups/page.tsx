import type { Metadata } from "next";
import { count, PageTitle, Section, Table } from "@/components/admin/ui";
import { signupAnalytics } from "@/server/admin/queries";
import { requireStaff } from "@/server/admin/staff-auth";
import { classroomStats, usageStats } from "@/server/ops/operations";
import { canStaff } from "@/server/policy/staff";

export const metadata: Metadata = { title: "Usage" };

/** A share means nothing while there are only a few. */
const SHARE_FROM = 20;
const share = (part: number, whole: number) =>
  whole < SHARE_FROM ? "" : `${Math.round((part / whole) * 100)}%`;
const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** Up, down or the same, in numbers of things and never in percent: small numbers jump about. */
function change(now: number, before: number): string {
  if (now === before) return now === 0 ? "" : "The same";
  return now > before ? `${count(now - before)} more` : `${count(before - now)} fewer`;
}

export default async function SignupsPage() {
  const staff = await requireStaff("view_analytics");
  const [a, { last, before }, classes] = await Promise.all([
    signupAnalytics(),
    usageStats(),
    classroomStats(),
  ]);
  const max = Math.max(1, ...a.perDay.map((d) => d.count));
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
      <PageTitle title="Usage">
        What people do with Connect. Counts only: nobody is followed around, so Connect cannot say
        how many come back.
      </PageTitle>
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
              <td className="text-text-2 tabular-nums">{change(last[key], before[key])}</td>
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
      <Section title="Classes now">
        <p className="max-w-prose text-text-2">
          {classes.classes === 0 && classes.archived === 0
            ? "There are no classes yet."
            : `${count(classes.classes)} active and ${count(classes.archived)} archived, with ${count(classes.teachers)} teachers and ${count(classes.students)} students. They have ${count(classes.assignments)} assignments, and ${count(classes.turnedIn)} of ${count(classes.submissions)} started pieces of work were turned in.`}
        </p>
      </Section>
      <Section title="New accounts, day by day">
        <ol className="space-y-1" aria-label="Accounts created per day, oldest first">
          {a.perDay.map((d, i) => {
            const today = i === a.perDay.length - 1;
            return (
              <li
                key={d.day}
                className="grid grid-cols-[5.5rem_minmax(0,1fr)_3rem] items-center gap-3 text-sm"
              >
                <span className="text-text-2">
                  {today ? "Today so far" : day.format(new Date(`${d.day}T00:00:00Z`))}
                </span>
                <span className="h-3">
                  <span
                    className={`block h-3 rounded-sm ${today ? "border border-dashed border-accent" : "bg-accent"} ${d.count === 0 ? "hidden" : ""}`}
                    style={{ width: `${(d.count / max) * 100}%` }}
                  />
                </span>
                <span className="text-right tabular-nums">{count(d.count)}</span>
              </li>
            );
          })}
        </ol>
        <p className="mt-3 text-sm text-text-2">Days run from midnight to midnight UTC.</p>
      </Section>
      {canStaff(staff.role, "export_reports").allowed ? (
        <Section title="Take the numbers with you">
          <p className="mb-3 max-w-prose text-sm text-text-2">
            Daily counts for the last 90 days, without names or emails. Downloads are logged.
          </p>
          <a
            href="/admin/operations/usage-report"
            download
            className="inline-flex h-10 items-center rounded-md border border-border-strong px-4 text-sm font-medium hover:bg-surface"
          >
            Download as CSV
          </a>
        </Section>
      ) : null}
    </>
  );
}
