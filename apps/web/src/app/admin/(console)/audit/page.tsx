import type { Metadata } from "next";
import Link from "next/link";
import { ACTION_LABEL, count, Pages, PageTitle, Table, When } from "@/components/admin/ui";
import { Select } from "@/components/auth/parts";
import { Button } from "@/components/ui/button";
import { accountIds, listAudit, namesFor } from "@/server/admin/queries";
import { requireStaff } from "@/server/admin/staff-auth";
import { BRAKES } from "@/server/brakes";
import { canStaff } from "@/server/policy/staff";

export const metadata: Metadata = { title: "Audit log" };

const BRAKE_NAMES: Record<string, string> = Object.fromEntries(
  Object.entries(BRAKES).map(([key, b]) => [key, b.title]),
);

export default async function AuditPage({ searchParams }: PageProps<"/admin/audit">) {
  const staff = await requireStaff("view_audit");
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const filter = { action: one(sp.action), actorKind: one(sp.who), target: one(sp.target) };
  const { rows, total, page, pages } = await listAudit(filter, Number(one(sp.page)));
  const ids = rows.flatMap((r) => [r.actorId, r.targetId]);
  const [names, people] = await Promise.all([namesFor(ids), accountIds(ids)]);
  const open = canStaff(staff.role, "view_user_detail").allowed;
  const Who = ({ id }: { id: string }) =>
    open && people.has(id) ? (
      <Link href={`/admin/users/${id}`} className="underline decoration-border-strong">
        {names.get(id) || "No name yet"}
      </Link>
    ) : (
      <span className="break-all">{BRAKE_NAMES[id] ?? (names.get(id) || id)}</span>
    );
  const target = filter.target;
  const query = new URLSearchParams(
    Object.entries({ action: filter.action, who: filter.actorKind, target: filter.target }).filter(
      ([, v]) => v,
    ),
  ).toString();
  const pageLink = (p: number) =>
    `/admin/audit?${new URLSearchParams([...new URLSearchParams(query), ["page", String(p)]])}`;
  return (
    <>
      <PageTitle title="Audit log">
        Every staff action and security event. Entries cannot be edited. Network addresses are
        shortened before they are stored.
      </PageTitle>
      <form className="mb-6 flex flex-wrap items-end gap-3">
        <div className="basis-64">
          <label htmlFor="action" className="mb-1.5 block text-sm font-medium">
            Event
          </label>
          <Select id="action" name="action" defaultValue={filter.action}>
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
        <div className="basis-40">
          <label htmlFor="who" className="mb-1.5 block text-sm font-medium">
            Done by
          </label>
          <Select id="who" name="who" defaultValue={filter.actorKind}>
            <option value="">Anyone</option>
            <option value="staff">Staff</option>
            <option value="user">People using Connect</option>
          </Select>
        </div>
        {filter.target ? <input type="hidden" name="target" value={filter.target} /> : null}
        <Button type="submit" variant="secondary" size="lg">
          Filter
        </Button>
        {canStaff(staff.role, "export_audit").allowed ? (
          <a
            href={`/admin/audit/export${query ? `?${query}` : ""}`}
            className="inline-flex h-12 items-center text-sm text-accent underline"
          >
            Download as CSV
          </a>
        ) : null}
      </form>
      <p className="mb-3 text-sm text-text-2">
        {count(total)} {total === 1 ? "entry" : "entries"}
        {target ? ` about or by ${names.get(target) || target}` : ""}, newest first.{" "}
        {query ? (
          <Link href="/admin/audit" className="text-accent underline">
            Show everything
          </Link>
        ) : null}
      </p>
      <Table head={["When", "Event", "By", "About", "Reason", "Network"]}>
        {rows.map((r) => (
          <tr key={r.id}>
            <td className="whitespace-nowrap">
              <When date={r.createdAt} />
            </td>
            <td>{ACTION_LABEL[r.action] ?? r.action}</td>
            <td>
              {r.actorKind === "staff" ? "Staff: " : ""}
              {r.actorId ? <Who id={r.actorId} /> : r.actorKind === "system" ? "System" : "Unknown"}
            </td>
            <td>{r.targetId && r.targetId !== r.actorId ? <Who id={r.targetId} /> : null}</td>
            <td className="max-w-sm break-words">{r.reason}</td>
            <td className="font-mono text-xs">{r.ipPrefix}</td>
          </tr>
        ))}
      </Table>
      <Pages page={page} pages={pages} link={pageLink} />
    </>
  );
}
