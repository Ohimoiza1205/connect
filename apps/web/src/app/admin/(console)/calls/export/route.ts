import { headers } from "next/headers";
import { staffZone } from "@/server/admin/audit-log";
import { requireStaff } from "@/server/admin/staff-auth";
import { auditFirst } from "@/server/audit";
import { callFilter, outcomeOf, secondsOf } from "@/server/ops/call-filter";
import { compareTable } from "@/server/ops/call-compare";
import { toCsv } from "@/server/ops/csv";
import { callsFor } from "@/server/ops/calls";

/** Calls as CSV: each of them, or the table on Compare. Nobody is in it, the host neither. */
export async function GET(request: Request) {
  const staff = await requireStaff("export_reports");
  const params = new URL(request.url).searchParams;
  const get = (key: string) => params.get(key) ?? "";
  const filter = callFilter(get);
  const compare = get("table") === "compare";
  await auditFirst("admin_exported_report", {
    actorKind: "staff",
    actorId: staff.id,
    headers: await headers(),
    meta: { report: compare ? "calls_compared" : "calls" },
  });
  const c = await callsFor(filter, await staffZone(), new Date(), false);
  let csv: string;
  if (compare) {
    const t = compareTable(c, get);
    csv = toCsv(
      [t.byLabel, ...t.columns.map((x) => x.label)],
      t.rows.map((r) => [r.label, ...r.cells.map((v) => v ?? "")]),
    );
  } else {
    csv = toCsv(
      [
        "started_utc",
        "ended_utc",
        "seconds",
        "kind",
        "outcome",
        "ended_by",
        "people",
        "guests",
        "most_at_once",
        "seconds_of_everyone",
        "planned_utc",
        "planned_minutes",
        "host_came_after_seconds",
        "people_with_bad_connection",
        "broken_connections",
        "whiteboard_minutes",
        "shared_screen_minutes",
        "camera_person_minutes",
        "breakout_minutes",
        "recording_minutes",
      ],
      c.rows.map((r) => [
        r.startedAt,
        r.endedAt,
        secondsOf(r, c.now),
        r.kind,
        outcomeOf(r),
        r.ending,
        r.people,
        r.guests,
        r.peak,
        r.personSec,
        r.plannedAt,
        r.plannedMin,
        r.hostWait,
        r.troubled,
        r.lost,
        r.boardMin,
        r.screenMin,
        r.cameraMin,
        r.roomsMin,
        r.recordMin,
      ]),
    );
  }
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="connect-calls-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
