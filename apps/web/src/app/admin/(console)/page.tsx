import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PageTitle, Section, Stat } from "@/components/admin/ui";
import { Badge } from "@/components/site/page";
import { overview } from "@/server/admin/queries";
import { requireStaff } from "@/server/admin/staff-auth";
import { db } from "@/server/db";
import { canStaff } from "@/server/policy/staff";
import { getSystemStatus } from "@/server/status";

export const metadata: Metadata = { title: "Admin overview" };

async function databaseCheck() {
  const started = performance.now();
  try {
    await db().$queryRaw`SELECT 1`;
    return { ok: true, ms: Math.round(performance.now() - started) };
  } catch {
    return { ok: false, ms: null };
  }
}

export default async function OverviewPage() {
  const staff = await requireStaff();
  if (!canStaff(staff.role, "view_overview").allowed) {
    redirect(canStaff(staff.role, "view_users").allowed ? "/admin/users" : "/admin/settings");
  }
  const [o, status, database, openAlerts] = await Promise.all([
    overview(),
    getSystemStatus(),
    databaseCheck(),
    db().opsAlert.count({ where: { resolvedAt: null } }),
  ]);
  return (
    <>
      <PageTitle title="Overview">
        Real counts from the database, as of this page load. No content of anyone&apos;s calls,
        classes or boards is visible here, by design.
      </PageTitle>
      <div className="grid grid-cols-2 gap-x-6 gap-y-6 lg:grid-cols-4">
        <Stat label="People with an account" value={o.total} />
        <Stat label="New today (UTC)" value={o.today} />
        <Stat label="New in 7 days" value={o.week} />
        <Stat label="New in 30 days" value={o.month} />
        <Stat label="Signed in, last 24 hours" value={o.active1} />
        <Stat label="Signed in, last 30 days" value={o.active30} />
        <Stat label="Waiting for a parent" value={o.pendingGuardian} />
        <Stat label="Paused accounts" value={o.suspended} />
      </div>
      {openAlerts > 0 ? (
        <p role="status" className="mt-8 text-sm font-medium text-danger">
          {openAlerts === 1 ? "1 open alert" : `${openAlerts} open alerts`}.{" "}
          {canStaff(staff.role, "view_operations").allowed ? (
            <Link href="/admin/operations" className="underline">
              See Operations
            </Link>
          ) : null}
        </p>
      ) : null}
      <Section title="Systems">
        <ul className="space-y-2 text-sm">
          <li className="flex flex-wrap items-center gap-3">
            <Badge tone={database.ok ? "success" : "danger"}>
              {database.ok ? "Working" : "Not responding"}
            </Badge>
            <span>Database{database.ms !== null ? ` (answered in ${database.ms} ms)` : ""}</span>
          </li>
          {status.components.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-3">
              <Badge
                tone={
                  c.state === "operational"
                    ? "success"
                    : c.state === "not_launched"
                      ? "neutral"
                      : "danger"
                }
              >
                {c.state === "operational"
                  ? "Working"
                  : c.state === "not_launched"
                    ? "Not set up here"
                    : "Problem"}
              </Badge>
              <span>{c.name}</span>
            </li>
          ))}
        </ul>
      </Section>
      {o.deletion > 0 ? (
        <p className="mt-8 text-sm text-text-2">
          {o.deletion} {o.deletion === 1 ? "account is" : "accounts are"} in the 30-day deletion
          grace period.
        </p>
      ) : null}
    </>
  );
}
