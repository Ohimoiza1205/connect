import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle, statusLabel, Table, When } from "@/components/admin/ui";
import { Select, TextInput } from "@/components/auth/parts";
import { Button } from "@/components/ui/button";
import { listUsers } from "@/server/admin/queries";
import { requireStaff } from "@/server/admin/staff-auth";

export const metadata: Metadata = { title: "People" };

const FILTERS = [
  ["", "Everyone"],
  ["active", "Active"],
  ["pending_guardian", "Waiting for parent"],
  ["suspended", "Paused"],
  ["pending_deletion", "Deletion requested"],
] as const;

export default async function UsersPage({ searchParams }: PageProps<"/admin/users">) {
  await requireStaff("view_users");
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const q = one(sp.q);
  const status = one(sp.status);
  const page = Number(one(sp.page)) || 1;
  const result = await listUsers({ q, status, page });
  const link = (p: number) =>
    `/admin/users?${new URLSearchParams({ ...(q ? { q } : {}), ...(status ? { status } : {}), page: String(p) })}`;

  return (
    <>
      <PageTitle title="People">
        Account details only. Opening someone&apos;s record is written to the audit log.
      </PageTitle>
      <form role="search" className="mb-6 flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1 basis-64">
          <label htmlFor="q" className="mb-1.5 block text-sm font-medium">
            Search by name, email or ID
          </label>
          <TextInput id="q" name="q" defaultValue={q} type="search" />
        </div>
        <div className="basis-48">
          <label htmlFor="status" className="mb-1.5 block text-sm font-medium">
            Status
          </label>
          <Select id="status" name="status" defaultValue={status}>
            {FILTERS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </div>
        <Button type="submit" variant="secondary" size="lg">
          Search
        </Button>
      </form>
      <p className="mb-3 text-sm text-text-2" role="status">
        {result.total} {result.total === 1 ? "person" : "people"}
      </p>
      <Table head={["Name", "Email", "Joined", "Email verified", "Status", "Last sign-in"]}>
        {result.rows.map((u) => (
          <tr key={u.id}>
            <td>
              <Link href={`/admin/users/${u.id}`} className="text-accent underline">
                {u.name || "(no name yet)"}
              </Link>
            </td>
            <td className="break-all">{u.email}</td>
            <td>
              <When date={u.createdAt} />
            </td>
            <td>{u.emailVerified ? "Yes" : "No"}</td>
            <td>{statusLabel(u.status, u.deletionRequestedAt)}</td>
            <td>
              <When date={u.lastSignIn} />
            </td>
          </tr>
        ))}
      </Table>
      {result.pages > 1 ? (
        <nav aria-label="Pages" className="mt-4 flex gap-4 text-sm">
          {result.page > 1 ? <Link href={link(result.page - 1)}>Previous</Link> : null}
          <span>
            Page {result.page} of {result.pages}
          </span>
          {result.page < result.pages ? <Link href={link(result.page + 1)}>Next</Link> : null}
        </nav>
      ) : null}
    </>
  );
}
