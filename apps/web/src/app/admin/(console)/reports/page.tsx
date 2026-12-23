import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { reopenReportsAction } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { CaseDecision } from "@/components/admin/case-decision";
import { PageTitle, statusLabel, Table, When } from "@/components/admin/ui";
import { closedReports, openCases, type ReportCase } from "@/server/admin/reports";
import { requireStaff } from "@/server/admin/staff-auth";
import { auditView } from "@/server/audit";
import { REPORT_REASONS, type ReportReason } from "@/server/messages/rules";
import { canStaff } from "@/server/policy/staff";

export const metadata: Metadata = { title: "Reports" };

const reasonText = (r: string) => REPORT_REASONS[r as ReportReason] ?? r;

function PersonLink({ person, link }: { person: ReportCase["person"]; link: boolean }) {
  if (!person) return <>Deleted account</>;
  if (!link) return <>{person.name}</>;
  return (
    <Link href={`/admin/users/${person.id}`} className="underline decoration-border-strong">
      {person.name}
    </Link>
  );
}

function Case({ c, link, canPause }: { c: ReportCase; link: boolean; canPause: boolean }) {
  const id = c.reports[0]!.id;
  const reporters = new Set(c.reports.map((r) => r.reporterId)).size;
  const facts = [
    c.reports.length === 1
      ? "1 report"
      : `${c.reports.length} reports from ${reporters === 1 ? "one person" : `${reporters} people`}`,
    c.person?.isMinor ? "is under 18" : null,
    c.person && c.person.status !== "active"
      ? `account ${statusLabel(c.person.status).toLowerCase()}`
      : null,
    c.earlier.paused
      ? `paused after reports ${c.earlier.paused === 1 ? "before" : "more than once"}`
      : null,
    c.earlier.noAction
      ? `${c.earlier.noAction} earlier ${c.earlier.noAction === 1 ? "report" : "reports"} closed without action`
      : null,
  ].filter(Boolean);
  return (
    <li className="border-t border-border py-8 first:border-t-0 first:pt-0">
      <article aria-labelledby={`case-${id}`} className={c.decided ? "text-text-2" : undefined}>
        <h2 id={`case-${id}`} className="text-xl font-semibold text-text">
          <PersonLink person={c.person} link={link} />
        </h2>
        <p className="mt-0.5 text-sm text-text-2">
          {facts.join(", ")}
          {c.person ? (
            <>
              , joined <When date={c.person.createdAt} day />
            </>
          ) : null}
        </p>
        <ol className="mt-5 space-y-5">
          {c.reports.map((r) => (
            <li key={r.id} className="grid gap-x-6 gap-y-1 sm:grid-cols-[11rem_minmax(0,1fr)]">
              <div className="text-sm text-text-2">
                <When date={r.createdAt} />
                <span className="block">
                  by <PersonLink person={r.reporter} link={link} />
                </span>
                {r.reporter?.isMinor ? (
                  <span className="block font-medium text-warning">Under 18</span>
                ) : null}
              </div>
              <div className="min-w-0">
                <p className="font-medium">{reasonText(r.reason)}</p>
                {r.details ? (
                  <p className="mt-1 max-w-prose break-words whitespace-pre-wrap">{r.details}</p>
                ) : null}
                {r.excerpt ? (
                  <figure className="mt-3 max-w-prose rounded-md bg-surface px-4 py-3">
                    <figcaption className="mb-1 text-sm text-text-2">
                      Messages the reporter chose to share
                    </figcaption>
                    <p className="text-sm break-words whitespace-pre-wrap">{r.excerpt}</p>
                  </figure>
                ) : null}
                {!r.details && !r.excerpt ? (
                  <p className="text-sm text-text-2">Sent without a note or messages.</p>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
        <div className="mt-6 sm:pl-[12.5rem]">
          <CaseDecision
            caseId={id}
            reportIds={c.reports.map((r) => r.id)}
            name={c.person?.name ?? null}
            canPause={canPause && c.person !== null}
            paused={c.person?.status === "suspended"}
            personId={link ? (c.person?.id ?? null) : null}
            decided={c.decided}
          />
        </div>
      </article>
    </li>
  );
}

/**
 * Reports people sent about others (COM-05), one case for each person reported. Staff see only what
 * the reporter chose to send. Nothing else from conversations is visible here.
 */
export default async function ReportsPage({ searchParams }: PageProps<"/admin/reports">) {
  const staff = await requireStaff("handle_reports");
  await auditView("admin_viewed_reports", staff.id, await headers());
  const closed = (await searchParams).show === "closed";
  const can = (a: Parameters<typeof canStaff>[1]) => canStaff(staff.role, a).allowed;
  const link = can("view_user_detail");
  const tab = (active: boolean) =>
    `inline-flex h-10 items-center border-b-2 ${active ? "border-accent font-medium" : "border-transparent text-text-2 hover:text-text"}`;

  return (
    <>
      <PageTitle title="Reports">
        You see only what the person reporting chose to share, never the rest of a conversation.
      </PageTitle>
      <nav aria-label="Reports" className="mb-8 flex gap-6 border-b border-border-subtle text-sm">
        <Link
          href="/admin/reports"
          aria-current={closed ? undefined : "page"}
          className={tab(!closed)}
        >
          To decide
        </Link>
        <Link
          href="/admin/reports?show=closed"
          aria-current={closed ? "page" : undefined}
          className={tab(closed)}
        >
          Decided
        </Link>
      </nav>
      {closed ? <Closed link={link} /> : <Open link={link} canPause={can("suspend_account")} />}
    </>
  );
}

async function Open({ link, canPause }: { link: boolean; canPause: boolean }) {
  const cases = await openCases({ settled: true });
  if (cases.length === 0) {
    return <p className="text-text-2">Nobody has been reported. New reports appear here.</p>;
  }
  return (
    <ol>
      {cases.map((c) => (
        <Case key={c.reports[0]!.id} c={c} link={link} canPause={canPause} />
      ))}
    </ol>
  );
}

async function Closed({ link }: { link: boolean }) {
  const reports = await closedReports();
  if (reports.length === 0) return <p className="text-text-2">Nothing decided yet.</p>;
  return (
    <Table head={["About", "Reason", "Decision", "Decided", ""]} label="Decided reports">
      {reports.map((r) => (
        <tr key={r.id}>
          <td>
            <PersonLink person={r.target} link={link} />
          </td>
          <td>
            {reasonText(r.reason)}
            {r.details ? (
              <span className="block max-w-sm break-words text-text-2">{r.details}</span>
            ) : null}
          </td>
          <td>
            {r.outcome === "paused"
              ? "Paused the account"
              : r.outcome === "no_action"
                ? "No action"
                : "Closed"}
            {r.note ? (
              <span className="block max-w-sm break-words text-text-2">{r.note}</span>
            ) : null}
          </td>
          <td>
            <When date={r.closedAt} />
          </td>
          <td>
            <ActionForm
              action={reopenReportsAction}
              submitLabel="Open again"
              variant="secondary"
              className="max-md:mt-2"
            >
              <input type="hidden" name="report" value={r.id} />
            </ActionForm>
          </td>
        </tr>
      ))}
    </Table>
  );
}
