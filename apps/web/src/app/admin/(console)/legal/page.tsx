import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle, Section, Table, When } from "@/components/admin/ui";
import { Badge } from "@/components/site/page";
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
      <PageTitle title="Legal">
        Policy versions and how many people accepted each, deletion requests, and parent approvals
        in progress. Changing a policy is done in the code for now, with a lawyer&apos;s review.
      </PageTitle>
      <Table head={["Policy", "Version", "Status", "Accepted by"]}>
        {legalDocs.map((d) => (
          <tr key={d.slug}>
            <td>{d.title}</td>
            <td>{d.version}</td>
            <td>
              <Badge tone={d.reviewed ? "success" : "warning"}>
                {d.reviewed ? "Reviewed" : "Draft, pending legal review"}
              </Badge>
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
          <p className="text-sm text-text-2">None.</p>
        ) : (
          <Table head={["Person", "Requested", "Deleted after"]}>
            {s.deletions.map((d) => (
              <tr key={d.id}>
                <td>
                  {seeUsers ? (
                    <Link href={`/admin/users/${d.id}`} className="text-accent underline">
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
        <p className="mt-3 text-sm text-muted">
          The job that erases accounts when the grace period ends arrives in Phase 16. Until then,
          nothing is erased automatically.
        </p>
      </Section>
      <Section title="Parent approvals">
        <p className="text-sm text-text-2">
          {s.guardians} waiting for a parent or guardian to answer.
        </p>
      </Section>
    </>
  );
}
