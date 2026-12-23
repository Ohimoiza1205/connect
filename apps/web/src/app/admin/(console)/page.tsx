import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { resolveAlert } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { DayLines } from "@/components/admin/day-lines";
import { LiveRefresh } from "@/components/admin/live-refresh";
import { count as grouped, When } from "@/components/admin/ui";
import { requireStaff } from "@/server/admin/staff-auth";
import { today, type NeedsYou } from "@/server/admin/today";
import { canStaff } from "@/server/policy/staff";

export const metadata: Metadata = { title: "Today" };

const count = (n: number, one: string, many: string) => `${grouped(n)} ${n === 1 ? one : many}`;

function Item({ item }: { item: NeedsYou }) {
  return (
    <li className="grid gap-x-8 gap-y-3 border-t border-border-subtle py-5 lg:grid-cols-[minmax(0,1fr)_auto]">
      <div
        className={item.urgent ? "border-l-4 border-danger pl-4" : "border-l-4 border-border pl-4"}
      >
        <h2 className="text-lg leading-snug font-semibold">{item.title}</h2>
        <p className="mt-1 max-w-prose text-text-2">{item.advice}</p>
        {item.since ? (
          <p className="mt-1 text-sm text-muted">
            {item.key === "blind"
              ? "Last check "
              : item.key === "reports"
                ? "Oldest from "
                : "Since "}
            <When date={item.since} />
          </p>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-3 pl-5 lg:self-center lg:pl-0">
        {item.link ? (
          <Link
            href={item.link.href}
            className="inline-flex h-10 items-center rounded-md border border-border-strong bg-raised px-4 font-medium hover:bg-surface"
          >
            {item.link.label}
          </Link>
        ) : null}
        {item.alertId ? (
          <ActionForm
            action={resolveAlert}
            submitLabel="Mark as handled"
            variant="ghost"
            className="contents"
          >
            <input type="hidden" name="alertId" value={item.alertId} />
          </ActionForm>
        ) : null}
      </div>
    </li>
  );
}

/**
 * The first page of Admin answers one question: does anything need me? What does comes first, in
 * order, with what to do. How the day went comes after. No totals for their own sake (D-050).
 */
export default async function TodayPage() {
  const staff = await requireStaff();
  if (!canStaff(staff.role, "view_overview").allowed) {
    redirect(canStaff(staff.role, "view_users").allowed ? "/admin/users" : "/admin/settings");
  }
  const t = await today(staff);
  const urgent = t.items.filter((i) => i.urgent).length;
  const made = [
    count(t.visit.people, "new person", "new people"),
    count(t.visit.meetings, "meeting made", "meetings made"),
    count(t.visit.boards, "whiteboard made", "whiteboards made"),
  ];
  return (
    <>
      <LiveRefresh seconds={60} />
      <p role="status" className="sr-only">
        {t.items.length === 0 ? "Nothing needs you" : `Waiting for you: ${t.items.length}`}
      </p>
      <h1 className="text-3xl font-semibold tracking-tight">
        {t.items.length === 0
          ? "Nothing needs you."
          : `${count(t.items.length, "thing needs", "things need")} you.`}
      </h1>
      <p className="mt-1 text-text-2">
        {t.blind
          ? "What you see below may be out of date."
          : urgent > 0 && urgent < t.items.length
            ? `The first ${urgent === 1 ? "one is" : `${urgent} are`} urgent. `
            : null}
        {!t.blind && t.lastCheck ? (
          <>
            Connect last checked itself at <When date={t.lastCheck} />.
          </>
        ) : null}
      </p>

      {t.items.length > 0 ? (
        <ol className="mt-6 border-b border-border-subtle">
          {t.items.map((i) => (
            <Item key={i.key} item={i} />
          ))}
        </ol>
      ) : null}

      {t.brakes.length > 0 ? (
        <p className="mt-6 rounded-md bg-warning-subtle px-4 py-3">
          {t.brakes.map((b) => b.on).join(". ")}.{" "}
          <Link href="/admin/brakes" className="font-medium underline">
            Look, or end the pause
          </Link>
        </p>
      ) : null}

      {t.brakes.length === 0 && canStaff(staff.role, "pull_brakes").allowed ? (
        <p className="mt-6 text-sm text-text-2">
          Something being abused right now?{" "}
          <Link href="/admin/brakes" className="underline">
            Pause new accounts or guests
          </Link>
        </p>
      ) : null}

      <section aria-labelledby="day" className="mt-12">
        <h2 id="day" className="mb-3 text-lg font-semibold">
          The last 24 hours
        </h2>
        <DayLines lines={t.lines} now={t.now} />
      </section>

      <section aria-labelledby="people" className="mt-12 max-w-prose">
        <h2 id="people" className="mb-2 text-lg font-semibold">
          {t.visit.first ? "The last 7 days" : "Since your last visit"}
        </h2>
        <p className="text-text-2">
          {t.visit.first ? null : (
            <>
              That was <When date={t.visit.at} />.{" "}
            </>
          )}
          {`${made[0]}, ${made[1]} and ${made[2]}.`} Connect has{" "}
          <Link href="/admin/users" className="text-text underline decoration-border-strong">
            {count(t.total, "account", "accounts")}
          </Link>{" "}
          in all.
        </p>
        <p className="mt-2 text-text-2">
          {t.live === null ? (
            "Who is in a call right now is unknown: the video call server did not answer."
          ) : t.live.meetings === 0 ? (
            "Nobody is in a call right now."
          ) : (
            <>
              Right now{" "}
              <Link href="/admin/live" className="text-text underline decoration-border-strong">
                {count(t.live.people, "person is", "people are")} in{" "}
                {count(t.live.meetings, "call", "calls")}
              </Link>
              .
            </>
          )}
        </p>
      </section>
    </>
  );
}
