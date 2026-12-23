import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { Avatar } from "@/components/app/avatar";
import {
  AccountStatus,
  count,
  Empty,
  Pages,
  PageTitle,
  Table,
  Tabs,
  When,
} from "@/components/admin/ui";
import { listUsers } from "@/server/admin/queries";
import { requireStaff } from "@/server/admin/staff-auth";
import { auditView } from "@/server/audit";

export const metadata: Metadata = { title: "People" };

const FILTERS = [
  ["", "Everyone"],
  ["active", "Active"],
  ["pending_guardian", "Waiting for parent"],
  ["suspended", "Paused"],
  ["pending_deletion", "Deletion requested"],
] as const;

export default async function UsersPage({ searchParams }: PageProps<"/admin/users">) {
  const staff = await requireStaff("view_users");
  await auditView("admin_viewed_people", staff.id, await headers());
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const q = one(sp.q);
  const status = one(sp.status);
  const page = Number(one(sp.page)) || 1;
  const result = await listUsers({ q, status, page });
  const link = (p: number, withStatus = status, withQ = q) =>
    `/admin/users?${new URLSearchParams({
      ...(withQ ? { q: withQ } : {}),
      ...(withStatus ? { status: withStatus } : {}),
      ...(p > 1 ? { page: String(p) } : {}),
    })}`;

  return (
    <>
      <PageTitle title="People">
        Account details only. What you open here is written to the audit log.
      </PageTitle>
      <Tabs
        label="Status"
        tabs={FILTERS.map(([value, label]) => ({
          href: link(1, value),
          label,
          on: value === status,
        }))}
      />
      <p className="mb-3 text-sm text-text-2" role="status">
        {count(result.total)} {result.total === 1 ? "person" : "people"}
        {q ? (
          <>
            {" "}
            matching &quot;{q}&quot;.{" "}
            <Link href={link(1, status, "")} className="text-accent underline">
              Clear the search
            </Link>
          </>
        ) : null}
      </p>
      {result.rows.length === 0 ? (
        <Empty>
          {q
            ? `Nobody matches "${q}"${status ? " with this status" : ""}. Try a part of the name or address, or ask which address they sign in with.`
            : "Nobody has this status right now."}
        </Empty>
      ) : (
        <Table head={["Name", "Email", "Status", "Joined", "Last sign-in"]} compact>
          {result.rows.map((u) => (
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
                <AccountStatus status={u.status} deletionRequestedAt={u.deletionRequestedAt}>
                  {u.emailVerified ? "" : ", email not checked"}
                </AccountStatus>
              </td>
              <td className="max-md:!hidden">
                <When date={u.createdAt} day />
              </td>
              <td>
                <When date={u.lastSignIn} />
              </td>
            </tr>
          ))}
        </Table>
      )}
      <Pages page={result.page} pages={result.pages} link={(p) => link(p)} />
    </>
  );
}
