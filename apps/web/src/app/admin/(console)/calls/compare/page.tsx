import type { Metadata } from "next";
import Link from "next/link";
import { heatOf } from "@/components/admin/calls/charts";
import { CallFilters, CallTabs, dayName, measureText, Since } from "@/components/admin/calls/parts";
import { AdminIcon } from "@/components/admin/icons";
import { LINK_BUTTON, PageTitle } from "@/components/admin/ui";
import { ZoneCookie } from "@/components/admin/zone";
import { Select } from "@/components/auth/parts";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { ZONE_COOKIE } from "@/server/admin/audit-log";
import { callsPage } from "@/server/admin/calls";
import { BY_OPTIONS, compareTable } from "@/server/ops/call-compare";
import { callQuery, GROUPS } from "@/server/ops/call-filter";
import { ADDS_UP, MEASURES } from "@/server/ops/call-stats";
import { callsFor } from "@/server/ops/calls";

export const metadata: Metadata = { title: "Compare calls" };

/** Light enough for the number on top. */
const SHADE = ["", "bg-accent/8", "bg-accent/16", "bg-accent/25", "bg-accent/35"];
const month = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

export default async function ComparePage({ searchParams }: PageProps<"/admin/calls/compare">) {
  const { filter, zone, one, can } = await callsPage(searchParams);
  const c = await callsFor(filter, zone, new Date(), false);
  const t = compareTable(c, one);
  const keep: Record<string, string> = {
    measure: t.measure,
    by: t.by,
    ...(t.split ? { split: t.split } : {}),
  };
  const label = (key: string, text: string) =>
    t.by === "day"
      ? dayName(key)
      : t.by === "week"
        ? `Week of ${dayName(key)}`
        : t.by === "month"
          ? month.format(new Date(`${key}-15T12:00:00Z`))
          : text;
  // Shaded within the inner cells: "All" would drown them where it adds up.
  const inner = t.rows.flatMap((r) => (t.split ? r.cells.slice(0, -1) : r.cells));
  const high = Math.max(0, ...inner.map((v) => v ?? 0));
  const pick = (
    name: string,
    text: string,
    options: { key: string; label: string }[],
    on: string,
  ) => (
    <label className="block text-sm font-medium">
      <span className="mb-1 block">{text}</span>
      <Select name={name} defaultValue={on} className="h-10 font-normal">
        {options.map((o) => (
          <option key={o.key} value={o.key}>
            {o.label}
          </option>
        ))}
      </Select>
    </label>
  );
  return (
    <>
      <ZoneCookie name={ZONE_COOKIE} known={zone} />
      <PageTitle
        title="Calls"
        actions={
          can("export_reports") ? (
            <a
              href={`/admin/calls/export${callQuery(filter, { ...keep, table: "compare" })}`}
              download
              className={`${LINK_BUTTON} gap-2`}
            >
              <AdminIcon name="download" size={18} />
              Download as CSV
            </a>
          ) : null
        }
      />
      <CallTabs on="/admin/calls/compare" filter={filter} />
      <CallFilters filter={filter} path="/admin/calls/compare" keep={keep} />
      <Since since={c.since} from={c.from} cut={c.cut} />
      <form
        key={`${t.measure}${t.by}${t.split}`}
        className="mb-5 grid gap-3 rounded-lg bg-surface px-4 pt-3 pb-4 sm:grid-cols-3 lg:grid-cols-[repeat(3,minmax(0,16rem))_auto] lg:items-end"
      >
        {Object.entries(filter).map(([k, v]) =>
          v ? <input key={k} type="hidden" name={k} value={v} /> : null,
        )}
        {pick(
          "measure",
          "Show",
          Object.entries(MEASURES).map(([key, m]) => ({ key, label: m.label })),
          t.measure,
        )}
        {pick("by", "For each", BY_OPTIONS, t.by)}
        {pick(
          "split",
          "Split by",
          [
            { key: "", label: "Nothing" },
            ...Object.entries(GROUPS).map(([key, g]) => ({ key, label: g.label })),
          ],
          t.split,
        )}
        <Button
          type="submit"
          variant="secondary"
          size="sm"
          className="min-h-10 lg:justify-self-start"
        >
          Compare
        </Button>
      </form>
      <div
        role="region"
        aria-label="Comparison"
        tabIndex={0}
        className="max-h-[75dvh] overflow-auto rounded-lg border border-border-subtle"
      >
        <table className="w-full border-separate border-spacing-0 text-left text-sm">
          <thead>
            <tr>
              {[{ key: "by", label: t.byLabel }, ...t.columns].map((h, i) => (
                <th
                  key={h.key || "all"}
                  scope="col"
                  className={cn(
                    "sticky top-0 z-[2] h-10 border-b border-border-subtle bg-surface px-4 font-medium whitespace-nowrap text-text-2",
                    i === 0 && "left-0 z-[3]",
                    i > 0 && t.split && "text-right",
                  )}
                >
                  {h.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {t.rows.map((r) => (
              <tr key={r.key}>
                <th
                  scope="row"
                  className="sticky left-0 z-[1] h-9 border-b border-border-subtle bg-bg px-4 text-left font-medium whitespace-nowrap"
                >
                  {r.cells.at(-1) ? (
                    <Link
                      href={`/admin/calls/history${callQuery(filter, r.show)}`}
                      className="inline-flex min-h-9 items-center hover:underline"
                    >
                      {label(r.key, r.label)}
                    </Link>
                  ) : (
                    label(r.key, r.label)
                  )}
                </th>
                {r.cells.map((v, i) => {
                  const all = i === t.columns.length - 1;
                  const text = measureText(t.measure, v);
                  if (!t.split) {
                    return (
                      <td key={i} className="w-full border-b border-border-subtle px-4">
                        <span className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-3">
                          <span className="text-right tabular-nums">{text}</span>
                          <span aria-hidden className="flex h-3">
                            <span
                              className="rounded-r-[3px] bg-accent"
                              style={{ width: high ? `${((v ?? 0) / high) * 100}%` : 0 }}
                            />
                          </span>
                        </span>
                      </td>
                    );
                  }
                  const heat = all ? 0 : heatOf(v ?? 0, high);
                  return (
                    <td
                      key={i}
                      className={cn(
                        "border-b border-border-subtle px-4 text-right whitespace-nowrap tabular-nums",
                        all && "font-medium",
                        SHADE[heat],
                        heat === 4 && "font-semibold",
                      )}
                    >
                      {ADDS_UP.includes(t.measure) && v === 0 ? "" : text}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
