import type { Metadata } from "next";
import Link from "next/link";
import { ACTION_LABEL, count, Empty, Pages, PageTitle, When } from "@/components/admin/ui";
import { ZoneCookie } from "@/components/admin/zone";
import { Select, TextInput } from "@/components/auth/parts";
import { Button } from "@/components/ui/button";
import {
  auditFilter,
  auditQuery,
  listAudit,
  staffZone,
  ZONE_COOKIE,
} from "@/server/admin/audit-log";
import { accountIds, namesFor } from "@/server/admin/queries";
import { requireStaff } from "@/server/admin/staff-auth";
import { BRAKES } from "@/server/brakes";
import { utcToZoned } from "@/server/meetings/time";
import { canStaff } from "@/server/policy/staff";

export const metadata: Metadata = { title: "Audit log" };

const BRAKE_NAMES: Record<string, string> = Object.fromEntries(
  Object.entries(BRAKES).map(([key, b]) => [key, b.title]),
);

/** "Tuesday 15 December", with the year when it is not this one. */
function dayName(day: string, today: string): string {
  if (day === today) return "Today";
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: day.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric",
    timeZone: "UTC",
  })
    .format(new Date(`${day}T00:00:00Z`))
    .replace(",", "");
}

export default async function AuditPage({ searchParams }: PageProps<"/admin/audit">) {
  const staff = await requireStaff("view_audit");
  const sp = await searchParams;
  const one = (key: string) => (Array.isArray(sp[key]) ? sp[key][0] : sp[key]) ?? "";
  const filter = auditFilter(one);
  const zone = await staffZone();
  const { days, total, page, pages, often } = await listAudit(filter, zone, Number(one("page")));
  const ids = [
    ...days.flatMap((d) => d.rows.flatMap((r) => [r.actorId, r.targetId])),
    ...often.map((o) => o.id),
    filter.target || null,
  ];
  const [names, people] = await Promise.all([namesFor(ids), accountIds(ids)]);
  const open = canStaff(staff.role, "view_user_detail").allowed;
  const today = utcToZoned(new Date(), zone).date;
  const Who = ({ id }: { id: string }) =>
    open && people.has(id) ? (
      <Link href={`/admin/users/${id}`} className="underline decoration-border-strong">
        {names.get(id) || "No name yet"}
      </Link>
    ) : (
      <span className="break-all">{BRAKE_NAMES[id] ?? (names.get(id) || id)}</span>
    );
  const about = filter.target ? names.get(filter.target) || filter.target : null;
  const plain = filter.who === "staff" && !filter.action && !filter.day && !filter.from && !about;

  return (
    <>
      <ZoneCookie name={ZONE_COOKIE} known={zone} />
      <PageTitle title="Audit log">
        What was done in Admin, and every security event. Entries cannot be edited.
      </PageTitle>
      <form
        // A new form for each filter, or the fields would go on showing the one before.
        key={auditQuery(filter)}
        className="mb-5 grid gap-x-3 gap-y-3 rounded-lg bg-surface px-4 pt-3 pb-2 sm:grid-cols-2 xl:grid-cols-[14rem_20rem_11rem_auto] xl:items-end"
      >
        <div>
          <label htmlFor="who" className="mb-1 block text-sm font-medium">
            Done by
          </label>
          <Select className="h-10" id="who" name="who" defaultValue={filter.who}>
            <option value="staff">Me and other staff</option>
            <option value="user">People using Connect</option>
            <option value="all">Everyone</option>
          </Select>
        </div>
        <div>
          <label htmlFor="action" className="mb-1 block text-sm font-medium">
            Event
          </label>
          <Select className="h-10" id="action" name="action" defaultValue={filter.action}>
            <option value="">All events</option>
            {Object.entries(ACTION_LABEL)
              .sort(([, a], [, b]) => a.localeCompare(b))
              .map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
          </Select>
        </div>
        <div>
          <label htmlFor="day" className="mb-1 block text-sm font-medium">
            Day
          </label>
          <TextInput
            className="h-10"
            id="day"
            name="day"
            type="date"
            max={today}
            defaultValue={filter.day}
          />
        </div>
        {filter.target ? <input type="hidden" name="target" value={filter.target} /> : null}
        <Button
          type="submit"
          variant="secondary"
          className="min-h-10 sm:self-end sm:justify-self-start"
        >
          Show
        </Button>
        <label className="flex min-h-10 items-center gap-2 text-sm sm:col-span-2 xl:col-span-4">
          <input
            type="checkbox"
            name="looks"
            value="1"
            defaultChecked={filter.looks}
            className="size-5 accent-accent"
          />
          Also show which pages staff only looked at
        </label>
      </form>
      <p className="mb-2 flex flex-wrap items-center gap-x-5 text-sm text-text-2">
        <span role="status">
          {count(total)} {total === 1 ? "entry" : "entries"}
          {about ? ` about or by ${about}` : ""}
          {filter.from && filter.to && !filter.day ? (
            <>
              {" "}
              between <When date={filter.from} /> and <When date={filter.to} />
            </>
          ) : null}
          , newest first
        </span>
        {plain ? null : (
          <Link
            href="/admin/audit"
            className="inline-flex min-h-10 items-center text-accent underline"
          >
            Clear
          </Link>
        )}
        {total > 0 && canStaff(staff.role, "export_audit").allowed ? (
          <a
            href={`/admin/audit/export?${auditQuery(filter)}`}
            className="inline-flex min-h-10 items-center text-accent underline"
          >
            {total === 1 ? "Download it as CSV" : `Download all ${count(total)} as CSV`}
          </a>
        ) : null}
      </p>
      {often.length > 0 ? (
        <p className="mb-6 rounded-lg bg-warning-subtle px-4 py-3 text-sm">
          More than once:{" "}
          {often.map((o, i) => (
            <span key={o.id}>
              {i > 0 ? ", " : ""}
              <Who id={o.id} /> {count(o.times)} times
            </span>
          ))}
          .
        </p>
      ) : null}
      {days.length === 0 ? (
        <Empty>
          {filter.day ? "Nothing was recorded on that day." : "Nothing was recorded for this."}
          {filter.who === "staff" && !filter.looks
            ? " Pages that were only looked at are left out."
            : ""}
        </Empty>
      ) : null}
      {days.map((d) => (
        <section key={d.day} aria-label={dayName(d.day, today)} className="mt-6">
          <h2 className="mb-2.5 text-[1.0625rem] font-semibold">{dayName(d.day, today)}</h2>
          <ol className="rounded-lg border border-border-subtle">
            {d.rows.map((r) => (
              <li
                key={r.id}
                className="grid grid-cols-[3.25rem_minmax(0,1fr)] gap-x-3 border-border-subtle px-4 py-2.5 text-sm not-first:border-t hover:bg-surface/60 md:grid-cols-[3.25rem_13rem_minmax(0,1fr)_8rem]"
              >
                <time
                  dateTime={r.createdAt.toISOString()}
                  title={r.createdAt.toISOString()}
                  className="text-text-2 tabular-nums"
                >
                  {utcToZoned(r.createdAt, zone).time}
                </time>
                <p className="min-w-0">
                  {r.actorId === staff.id ? (
                    "You"
                  ) : (
                    <>
                      {r.actorKind === "staff" && r.actorId ? "Staff: " : ""}
                      {r.actorId ? (
                        <Who id={r.actorId} />
                      ) : r.actorKind === "system" ? (
                        "Connect"
                      ) : (
                        "Someone unknown"
                      )}
                    </>
                  )}
                </p>
                <div className="min-w-0 max-md:col-start-2">
                  <p>
                    <span className="font-medium">{ACTION_LABEL[r.action] ?? r.action}</span>
                    {r.targetId && r.targetId !== r.actorId ? (
                      <>
                        : <Who id={r.targetId} />
                      </>
                    ) : null}
                  </p>
                  {r.reason ? (
                    <p className="max-w-prose break-words text-text-2">{r.reason}</p>
                  ) : null}
                </div>
                <p className="font-mono text-xs leading-5 text-muted max-md:col-start-2">
                  {r.ipPrefix}
                </p>
              </li>
            ))}
          </ol>
        </section>
      ))}
      <Pages page={page} pages={pages} link={(p) => `/admin/audit?${auditQuery(filter, p)}`} />
    </>
  );
}
