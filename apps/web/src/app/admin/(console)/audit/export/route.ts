import { ReadableStream as NodeStream } from "node:stream/web";
import { headers } from "next/headers";
import { auditFilter, auditQuery, auditRows, staffZone } from "@/server/admin/audit-log";
import { requireStaff } from "@/server/admin/staff-auth";
import { auditFirst } from "@/server/audit";

/** Quote every cell; prefix cells that spreadsheet apps would run as formulas. */
const cell = (v: unknown) => {
  const text = v instanceof Date ? v.toISOString() : String(v ?? "");
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
};

const encode = (text: string) => new TextEncoder().encode(text);
const HEAD = "time,action,actor_kind,actor_id,target_id,reason,ip_prefix";

/** CSV export of the audit log, all of it, for the Owner and the Auditor only (ADM 3.13). Logged. */
export async function GET(request: Request) {
  const staff = await requireStaff("export_audit");
  const params = new URL(request.url).searchParams;
  const filter = auditFilter((key) => params.get(key) ?? "");
  const zone = await staffZone();
  await auditFirst("admin_exported_audit", {
    actorKind: "staff",
    actorId: staff.id,
    headers: await headers(),
    meta: { filter: auditQuery(filter) },
  });
  async function* text() {
    // The mark at the start makes Excel read names with accents correctly.
    yield encode(`\uFEFF${HEAD}\r\n`);
    for await (const rows of auditRows(filter, zone)) {
      yield encode(
        rows
          .map(
            (r) =>
              [r.createdAt, r.action, r.actorKind, r.actorId, r.targetId, r.reason, r.ipPrefix]
                .map(cell)
                .join(",") + "\r\n",
          )
          .join(""),
      );
    }
  }
  return new Response(NodeStream.from(text()) as ReadableStream<Uint8Array>, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="connect-audit-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
