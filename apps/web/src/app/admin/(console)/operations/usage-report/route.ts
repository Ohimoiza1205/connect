import { headers } from "next/headers";
import { requireStaff } from "@/server/admin/staff-auth";
import { audit } from "@/server/audit";
import { dailyUsageCsv } from "@/server/ops/reports";

/** Daily usage counts for the last 90 days as CSV (ADM 3.18). Aggregates only; logged. */
export async function GET() {
  const staff = await requireStaff("export_reports");
  const csv = await dailyUsageCsv();
  await audit("admin_exported_report", {
    actorKind: "staff",
    actorId: staff.id,
    headers: await headers(),
    meta: { report: "daily_usage" },
  });
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="connect-usage-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
