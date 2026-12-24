import type { Metadata } from "next";
import Link from "next/link";
import { Empty, PageTitle, Section, Status, Table, When } from "@/components/admin/ui";
import { legalDocs } from "@/content/legal";
import { DELETION_GRACE_DAYS } from "@/server/account";
import { legalSummary } from "@/server/admin/queries";
import { requireStaff } from "@/server/admin/staff-auth";
import { canStaff } from "@/server/policy/staff";

export const metadata: Metadata = { title: "Legal" };

export default async function LegalPage() {
  const staff = await requireStaff("view_legal");
  const s = await legalSummary();
  const count = (policy: string, version: string) =>
    s.acceptances.find((a) => a.policy === policy && a.version === version)?._count._all ?? 0;
  const seeUsers = canStaff(staff.role, "view_user_detail").allowed;
  const DAY = 24 * 60 * 60 * 1000;
  return (
    <>
      <PageTitle title="Legal" />
      <Table head={["Policy", "Version", "Status", "Accepted by"]}>
        {legalDocs.map((d) => (
          <tr key={d.slug}>
            <td className="font-medium">{d.title}</td>
            <td>{d.version}</td>
            <td>
              <Status tone={d.reviewed ? "ok" : "warn"}>
                {d.reviewed ? "Reviewed" : "Draft, pending legal review"}
              </Status>
            </td>
            <td className="tabular-nums">
              {["terms", "privacy"].includes(d.slug)
                ? count(d.slug, d.version)
                : "Not asked at sign-up"}
            </td>
          </tr>
        ))}
      </Table>
      <Section title={`Deletion requests (${s.deletions.length})`}>
        {s.deletions.length === 0 ? (
          <Empty>None.</Empty>
        ) : (
          <Table head={["Person", "Requested", "Deleted after"]}>
            {s.deletions.map((d) => (
              <tr key={d.id}>
                <td>
                  {seeUsers ? (
                    <Link href={`/admin/users/${d.id}`} className="font-medium hover:underline">
                      {d.name || d.id}
                    </Link>
                  ) : (
                    <span className="font-mono text-xs">{d.id}</span>
                  )}
                </td>
                <td>
                  <When date={d.deletionRequestedAt} />
                </td>
                <td>
                  <When
                    date={
                      d.deletionRequestedAt
                        ? new Date(d.deletionRequestedAt.getTime() + DELETION_GRACE_DAYS * DAY)
                        : null
                    }
                  />
                </td>
              </tr>
            ))}
          </Table>
        )}
        <p className="mt-3 max-w-3xl text-sm text-text-2">
          {s.erased} {s.erased === 1 ? "account was" : "accounts were"} erased in the last 90 days.
        </p>
      </Section>
      <Section title="Data downloads">
        <p className="max-w-3xl text-sm text-text-2">
          {s.exports} {s.exports === 1 ? "download" : "downloads"} in the last 90 days. Answer
          requests by email within 30 days.
        </p>
      </Section>
      <Section title="Parent approvals">
        <p className="max-w-3xl text-sm text-text-2">
          {s.guardians} waiting for a parent or guardian to answer.
        </p>
      </Section>
    </>
  );
}
