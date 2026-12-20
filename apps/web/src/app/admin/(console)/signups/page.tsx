import type { Metadata } from "next";
import { PageTitle, Section, Stat } from "@/components/admin/ui";
import { signupAnalytics } from "@/server/admin/queries";
import { requireStaff } from "@/server/admin/staff-auth";

export const metadata: Metadata = { title: "Sign-ups" };

const pct = (part: number, whole: number) =>
  whole ? `${Math.round((part / whole) * 100)}%` : "No data";
const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

export default async function SignupsPage() {
  await requireStaff("view_analytics");
  const a = await signupAnalytics();
  const max = Math.max(1, ...a.perDay.map((d) => d.count));
  const last30 = a.perDay.reduce((sum, d) => sum + d.count, 0);
  return (
    <>
      <PageTitle title="Sign-ups">
        New accounts per day for the last 30 days (UTC). Connect does not track where people came
        from, so there is no referral data.
      </PageTitle>
      <div className="grid grid-cols-2 gap-6 lg:grid-cols-4">
        <Stat label="New in 30 days" value={last30} />
        <Stat
          label="Email verified"
          value={pct(a.verified, a.total)}
          note={`${a.verified} of ${a.total}`}
        />
        <Stat
          label="Finished sign-up"
          value={pct(a.onboarded, a.total)}
          note="Gave a name and birth month"
        />
        <Stat
          label="Use Google"
          value={pct(a.google, a.total)}
          note={`${a.email} use an email code only`}
        />
      </div>
      <Section title="Accounts created per day">
        <ol className="space-y-1" aria-label="Accounts created per day, oldest first">
          {a.perDay.map((d) => (
            <li
              key={d.day}
              className="grid grid-cols-[4.5rem_minmax(0,1fr)_2rem] items-center gap-3 text-sm"
            >
              <span className="text-text-2">{day.format(new Date(`${d.day}T00:00:00Z`))}</span>
              <span className="h-3 rounded-sm bg-surface">
                <span
                  className="block h-3 rounded-sm bg-accent"
                  style={{ width: `${(d.count / max) * 100}%` }}
                />
              </span>
              <span className="text-right tabular-nums">{d.count}</span>
            </li>
          ))}
        </ol>
      </Section>
      <Section title="From sign-up to first use">
        <p className="text-sm text-text-2">
          Created an account: {a.total}. Finished sign-up: {a.onboarded}. First meeting or class:
          not measurable until meetings and classes exist (Phases 08 and 11).
        </p>
      </Section>
    </>
  );
}
