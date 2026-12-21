import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle, Table, When } from "@/components/admin/ui";
import { closeReport } from "@/app/admin/actions";
import { requireStaff } from "@/server/admin/staff-auth";
import { db } from "@/server/db";
import { REPORT_REASONS, type ReportReason } from "@/server/messages/rules";

export const metadata: Metadata = { title: "Reports" };

/**
 * Reports people sent about others (COM-05). Staff see only what the reporter chose to send:
 * the reason, their note and, if they ticked the box, the reported person's last messages.
 * Nothing else from conversations is visible here.
 */
export default async function ReportsPage({ searchParams }: PageProps<"/admin/reports">) {
  await requireStaff("handle_reports");
  const sp = await searchParams;
  const closed = sp.show === "closed";
  const reports = await db().userReport.findMany({
    where: { status: closed ? "closed" : "open" },
    orderBy: { createdAt: closed ? "desc" : "asc" },
    take: 200,
    include: {
      reporter: { select: { id: true, name: true } },
      target: { select: { id: true, name: true, status: true } },
    },
  });
  return (
    <>
      <PageTitle title="Reports">
        Reports people sent about someone. You see only what the reporter chose to share. To act on
        an account, open it and pause it.
      </PageTitle>
      <p className="mb-4 text-sm">
        {closed ? (
          <Link href="/admin/reports" className="text-accent underline">
            Show open reports
          </Link>
        ) : (
          <Link href="/admin/reports?show=closed" className="text-accent underline">
            Show closed reports
          </Link>
        )}
      </p>
      {reports.length === 0 ? (
        <p className="text-text-2">{closed ? "No closed reports." : "No open reports."}</p>
      ) : (
        <Table head={["Sent", "About", "Reason", "What they shared", ""]} label="Reports">
          {reports.map((r) => (
            <tr key={r.id}>
              <td>
                <When date={r.createdAt} />
                <span className="block text-muted">by {r.reporter.name}</span>
              </td>
              <td>
                <Link href={`/admin/users/${r.target.id}`} className="text-accent underline">
                  {r.target.name}
                </Link>
                {r.target.status !== "active" ? (
                  <span className="block text-muted">Account {r.target.status}</span>
                ) : null}
              </td>
              <td>{REPORT_REASONS[r.reason as ReportReason] ?? r.reason}</td>
              <td className="max-w-md">
                {r.details ? <p className="whitespace-pre-wrap">{r.details}</p> : null}
                {r.excerpt ? (
                  <details className="mt-1">
                    <summary className="cursor-pointer text-accent">Messages they sent</summary>
                    <pre className="mt-1 text-xs whitespace-pre-wrap">{r.excerpt}</pre>
                  </details>
                ) : null}
                {!r.details && !r.excerpt ? <span className="text-muted">Nothing more</span> : null}
              </td>
              <td>
                {r.status === "open" ? (
                  <form action={closeReport.bind(null, r.id)}>
                    <button type="submit" className="text-accent underline">
                      Close
                    </button>
                  </form>
                ) : (
                  <When date={r.closedAt} />
                )}
              </td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
