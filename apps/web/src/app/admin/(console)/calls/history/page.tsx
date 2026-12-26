import type { Metadata } from "next";
import Link from "next/link";
import {
  CallFilters,
  CallTabs,
  kindLabel,
  OutcomeStatus,
  Since,
} from "@/components/admin/calls/parts";
import { AdminIcon } from "@/components/admin/icons";
import { count, Empty, LINK_BUTTON, Pages, PageTitle, Table, When } from "@/components/admin/ui";
import { ZoneCookie } from "@/components/admin/zone";
import { ZONE_COOKIE } from "@/server/admin/audit-log";
import { callsPage } from "@/server/admin/calls";
import { callQuery, outcomeOf, secondsOf, type CallRow } from "@/server/ops/call-filter";
import { lengthText } from "@/server/ops/call-findings";
import { callsFor, hostNames } from "@/server/ops/calls";

export const metadata: Metadata = { title: "Call history" };

const PER_PAGE = 50;
const SORTS = {
  newest: { label: "Newest", by: (r: CallRow) => r.startedAt.getTime() },
  longest: { label: "Longest", by: (r: CallRow, now: Date) => secondsOf(r, now) },
  largest: { label: "Most people", by: (r: CallRow) => r.people },
} as const;

export default async function CallHistoryPage({ searchParams }: PageProps<"/admin/calls/history">) {
  const { filter, zone, can, one } = await callsPage(searchParams);
  const c = await callsFor(filter, zone, new Date(), false);
  const sort = (Object.hasOwn(SORTS, one("sort")) ? one("sort") : "newest") as keyof typeof SORTS;
  const by = SORTS[sort].by;
  const rows = sort === "newest" ? c.rows : c.rows.toSorted((a, b) => by(b, c.now) - by(a, c.now));
  const pages = Math.max(1, Math.ceil(rows.length / PER_PAGE));
  const page = Math.min(pages, Math.max(1, Math.floor(Number(one("page"))) || 1));
  const shown = rows.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const named = can("view_user_detail");
  const names = named ? await hostNames(shown.map((r) => r.hostId)) : new Map<string, string>();
  const keep: Record<string, string> = sort === "newest" ? {} : { sort };
  const time = c.rows.reduce((n, r) => n + secondsOf(r, c.now), 0);
  return (
    <>
      <ZoneCookie name={ZONE_COOKIE} known={zone} />
      <PageTitle
        title="Calls"
        actions={
          can("export_reports") && rows.length > 0 ? (
            <a
              href={`/admin/calls/export${callQuery(filter)}`}
              download
              title="Without hosts. Downloads are logged."
              className={`${LINK_BUTTON} gap-2`}
            >
              <AdminIcon name="download" size={18} />
              Download as CSV
            </a>
          ) : null
        }
      />
      <CallTabs on="/admin/calls/history" filter={filter} />
      <CallFilters filter={filter} path="/admin/calls/history" keep={keep} />
      <Since since={c.since} from={c.from} cut={c.cut} />
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-6 text-sm">
        <p role="status" className="text-text-2">
          {count(rows.length)} {rows.length === 1 ? "call" : "calls"}
          {rows.length > 0 ? `, ${lengthText(time)} together` : ""}
        </p>
        <nav aria-label="Order" className="flex gap-x-5">
          {Object.entries(SORTS).map(([key, s]) => (
            <Link
              key={key}
              href={`/admin/calls/history${callQuery(filter, { sort: key === "newest" ? "" : key })}`}
              aria-current={key === sort ? "true" : undefined}
              className={`inline-flex min-h-9 items-center font-medium max-md:min-h-11 ${key === sort ? "text-text underline decoration-2 underline-offset-4" : "text-text-2 hover:text-text"}`}
            >
              {s.label}
            </Link>
          ))}
        </nav>
      </div>
      {shown.length === 0 ? (
        <Empty>No calls.</Empty>
      ) : (
        <Table
          head={["Started", "Length", "People", "Host", "Kind", "How it went", "Used"]}
          label="Call history"
        >
          {shown.map((r) => (
            <tr key={r.id}>
              <td className="whitespace-nowrap">
                <Link href={`/admin/calls/${r.id}`} className="font-medium hover:underline">
                  <When date={r.startedAt} />
                </Link>
              </td>
              <td className="font-medium whitespace-nowrap tabular-nums">
                {lengthText(secondsOf(r, c.now))}
              </td>
              <td className="whitespace-nowrap tabular-nums">
                {r.people}
                {r.guests > 0 ? (
                  <span className="text-text-2">
                    , {r.guests} {r.guests === 1 ? "guest" : "guests"}
                  </span>
                ) : null}
              </td>
              <td>
                {r.hostId === null ? (
                  <span className="text-text-2">Deleted account</span>
                ) : named ? (
                  <Link href={`/admin/users/${r.hostId}`} className="hover:underline">
                    {names.get(r.hostId) ?? "Deleted account"}
                  </Link>
                ) : (
                  <span className="font-mono text-xs">{r.hostId}</span>
                )}
              </td>
              <td className="whitespace-nowrap">{kindLabel(r.kind)}</td>
              <td className="whitespace-nowrap">
                <OutcomeStatus outcome={outcomeOf(r)} />
              </td>
              <td className="text-text-2">
                {[
                  r.boardMin > 0 && "Whiteboard",
                  r.screenMin > 0 && "Screen",
                  r.roomsMin > 0 && "Rooms",
                  r.recordMin > 0 && "Recording",
                ]
                  .filter(Boolean)
                  .join(", ")}
              </td>
            </tr>
          ))}
        </Table>
      )}
      <Pages
        page={page}
        pages={pages}
        words={["Back", "Next"]}
        link={(p) => `/admin/calls/history${callQuery(filter, { ...keep, page: p })}`}
      />
    </>
  );
}
