import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { resolveAlert } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { Avatar } from "@/components/app/avatar";
import { DayBars } from "@/components/admin/day-bars";
import { DayLines } from "@/components/admin/day-lines";
import { AdminIcon } from "@/components/admin/icons";
import { LiveRefresh } from "@/components/admin/live-refresh";
import {
  AccountStatus,
  count as grouped,
  LINK_BUTTON,
  Notice,
  PageTitle,
  Section,
  Status,
  Table,
  When,
} from "@/components/admin/ui";
import { requireStaff } from "@/server/admin/staff-auth";
import { today, type NeedsYou } from "@/server/admin/today";
import { auditView } from "@/server/audit";
import { canStaff } from "@/server/policy/staff";

export const metadata: Metadata = { title: "Today" };

const count = (n: number, one: string, many: string) => `${grouped(n)} ${n === 1 ? one : many}`;

/** A row, not a component: the table gives each cell its role and its column. */
function row(item: NeedsYou) {
  return (
    <tr key={item.key}>
      <td className="md:w-full">
        <span className="flex gap-3">
          <AdminIcon
            name={item.urgent ? "urgent" : "notice"}
            className={`mt-0.5 shrink-0 ${item.urgent ? "text-danger" : "text-warning"}`}
          />
          <span className="min-w-0">
            <span className="block text-[0.9375rem] font-medium">
              {item.urgent ? <span className="sr-only">Urgent: </span> : null}
              {item.title}
            </span>
            <span className="mt-0.5 block max-w-3xl text-text-2">{item.advice}</span>
          </span>
        </span>
      </td>
      <td className="whitespace-nowrap max-md:!hidden md:max-xl:hidden">{item.area}</td>
      <td className="whitespace-nowrap max-md:pl-8">
        {item.since ? <When date={item.since} /> : null}
      </td>
      <td>
        <span className="flex items-center justify-end gap-2 md:max-xl:flex-col-reverse md:max-xl:items-end max-md:mt-2 max-md:justify-start max-md:pl-8">
          {item.alertId ? (
            <ActionForm
              action={resolveAlert}
              submitLabel="Mark as handled"
              describes={item.title}
              variant="ghost"
              small
            >
              <input type="hidden" name="alertId" value={item.alertId} />
            </ActionForm>
          ) : null}
          {item.link ? (
            <Link href={item.link.href} className={LINK_BUTTON}>
              {item.link.label}
            </Link>
          ) : null}
        </span>
      </td>
    </tr>
  );
}

/**
 * The first page of Admin: what is waiting, whether everything works, and what happened. What waits
 * comes first, the most urgent on top, each with the page where it is dealt with (D-050, D-076).
 */
export default async function TodayPage() {
  const staff = await requireStaff();
  const can = (a: Parameters<typeof canStaff>[1]) => canStaff(staff.role, a).allowed;
  if (!can("view_overview")) redirect(can("view_users") ? "/admin/users" : "/admin/settings");
  // The newest accounts are on this page, so opening it is looking at people.
  if (can("view_users")) await auditView("admin_viewed_people", staff.id, await headers());
  const t = await today(staff);
  const since = [
    count(t.visit.people, "new account", "new accounts"),
    count(t.visit.meetings, "meeting", "meetings"),
    count(t.visit.boards, "whiteboard", "whiteboards"),
  ].join(", ");
  return (
    <>
      <LiveRefresh seconds={60} />
      <p role="status" className="sr-only">
        {t.items.length === 0 ? "Nothing needs you" : `Waiting for you: ${t.items.length}`}
      </p>
      <PageTitle
        title="Today"
        actions={
          can("pull_brakes") ? (
            <Link href="/admin/brakes" className={LINK_BUTTON}>
              Pause features
            </Link>
          ) : null
        }
      />

      {t.brakes.length > 0 ? (
        <Notice>
          {t.brakes.map((b) => b.on).join(". ")}.{" "}
          <Link href="/admin/brakes" className="font-medium underline">
            Look, or end the pause
          </Link>
        </Notice>
      ) : null}

      <Section
        title={t.items.length > 0 ? `Waiting for you (${t.items.length})` : "Waiting for you"}
        className="mt-0"
      >
        {t.items.length > 0 ? (
          <Table head={["What", "Area", "Since", ""]} hideBelowXl={1} label="Waiting for you">
            {t.items.map(row)}
          </Table>
        ) : (
          <div className="rounded-lg border border-border-subtle px-4 py-5 text-sm">
            <Status tone="ok">Nothing is waiting.</Status>
          </div>
        )}
      </Section>

      <div className="mt-9 grid gap-x-8 gap-y-9 xl:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0">
          <Section
            title="Activity"
            className="mt-0"
            aside={
              <>
                {t.visit.first ? "Last 7 days: " : "Since your last visit, "}
                {t.visit.first ? null : (
                  <>
                    <When date={t.visit.at} />:{" "}
                  </>
                )}
                {since}
              </>
            }
          >
            <div className="grid gap-4 lg:grid-cols-2">
              <DayBars title="New accounts" days={t.days.people} />
              <DayBars title="Meetings created" days={t.days.meetings} />
            </div>
          </Section>

          {t.newest ? (
            <Section
              title="Newest accounts"
              aside={
                <Link href="/admin/users" className="font-medium text-accent hover:underline">
                  {`All ${count(t.total, "account", "accounts")}`}
                </Link>
              }
            >
              <Table head={["Name", "Email", "Status", "Joined"]} label="Newest accounts" compact>
                {t.newest.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <Link
                        href={`/admin/users/${u.id}`}
                        className="inline-flex items-center gap-3 font-medium hover:underline"
                      >
                        <Avatar id={u.id} name={u.name} size={28} />
                        {u.name || "(no name yet)"}
                      </Link>
                    </td>
                    <td className="break-all text-text-2">{u.email}</td>
                    <td>
                      <AccountStatus
                        status={u.status}
                        deletionRequestedAt={u.deletionRequestedAt}
                      />
                    </td>
                    <td className="whitespace-nowrap">
                      <When date={u.createdAt} />
                    </td>
                  </tr>
                ))}
              </Table>
            </Section>
          ) : null}
        </div>

        <div className="min-w-0">
          <Section title="Calls now" className="mt-0">
            <div className="flex min-h-14 items-center justify-between gap-3 rounded-lg border border-border-subtle px-4 py-3 text-sm">
              {t.live === null ? (
                <Status tone="off">Unknown: the video server did not answer.</Status>
              ) : t.live.meetings === 0 ? (
                <span className="text-text-2">Nobody is in a call right now.</span>
              ) : (
                <>
                  <span>
                    {count(t.live.people, "person", "people")} in{" "}
                    {count(t.live.meetings, "call", "calls")}
                  </span>
                  <Link href="/admin/live" className="font-medium text-accent hover:underline">
                    Live calls
                  </Link>
                </>
              )}
            </div>
          </Section>
          <Section
            title="Services, last 24 hours"
            aside={
              t.lastCheck ? (
                <>
                  Checked <When date={t.lastCheck} />
                </>
              ) : null
            }
          >
            <DayLines lines={t.lines} now={t.now} />
          </Section>
        </div>
      </div>
    </>
  );
}
