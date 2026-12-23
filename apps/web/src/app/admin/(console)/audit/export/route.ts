import { headers } from "next/headers";
import { listAudit } from "@/server/admin/queries";
import { requireStaff } from "@/server/admin/staff-auth";
import { auditFirst } from "@/server/audit";

/** CSV export of the audit log, for the Owner and the Auditor only (ADM 3.13). Logged. */
export async function GET(request: Request) {
  const staff = await requireStaff("export_audit");
  const url = new URL(request.url);
  const filter = {
    action: url.searchParams.get("action") ?? "",
    actorKind: url.searchParams.get("who") ?? "",
    target: url.searchParams.get("target") ?? "",
  };
  const { rows } = await listAudit(filter, 1, 10_000);
  await auditFirst("admin_exported_audit", {
    actorKind: "staff",
    actorId: staff.id,
    headers: await headers(),
    meta: { rows: rows.length, ...filter },
  });
  // Quote every cell; prefix cells that spreadsheet apps would run as formulas.
  const cell = (v: unknown) => {
    const text = v instanceof Date ? v.toISOString() : String(v ?? "");
    const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
    return `"${safe.replaceAll('"', '""')}"`;
  };
  const head = ["time", "action", "actor_kind", "actor_id", "target_id", "reason", "ip_prefix"];
  const lines = rows.map((r) =>
    [r.createdAt, r.action, r.actorKind, r.actorId, r.targetId, r.reason, r.ipPrefix]
      .map(cell)
      .join(","),
  );
  return new Response([head.join(","), ...lines].join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="connect-audit-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
