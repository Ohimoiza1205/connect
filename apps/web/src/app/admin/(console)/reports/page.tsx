import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { reopenReportsAction } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { CaseDecision } from "@/components/admin/case-decision";
import {
  Empty,
  PageTitle,
  Pages,
  Status,
  statusLabel,
  Table,
  Tabs,
  When,
} from "@/components/admin/ui";
import { Avatar } from "@/components/app/avatar";
import { closedReports, openCases, type ReportCase } from "@/server/admin/reports";
import { requireStaff } from "@/server/admin/staff-auth";
import { auditView } from "@/server/audit";
import { REPORT_REASONS, type ReportReason } from "@/server/messages/rules";
import { canStaff } from "@/server/policy/staff";

export const metadata: Metadata = { title: "Reports" };

/** More than this and the page is too long to work through. */
const CASES = 10;
const REPORTS_SHOWN = 3;

const OUTCOMES: Record<string, string> = {
  paused: "Paused the account",
  kept_paused: "Kept the account paused",
  let_in: "Let them back in",
  no_action: "No action",
};

const reasonText = (r: string) => REPORT_REASONS[r as ReportReason] ?? r;

function PersonLink({
  person,
  link,
  guest = null,
}: {
  person: ReportCase["person"];
  link: boolean;
  /** Typed by hand, by someone without an account or by the person who reported. */
  guest?: string | null;
}) {
  if (!person) return <>{guest ? `"${guest}", no account known` : "Deleted account"}</>;
  if (!link) return <>{person.name}</>;
  return (
    <Link href={`/admin/users/${person.id}`} className="hover:underline">
      {person.name}
    </Link>
  );
}

function Report({ r, link }: { r: ReportCase["reports"][number]; link: boolean }) {
  return (
    <li className="grid gap-x-6 gap-y-1 border-border-subtle px-5 py-4 not-first:border-t sm:grid-cols-[10rem_minmax(0,1fr)]">
      <div className="text-sm text-text-2">
        <When date={r.createdAt} />
        <span className="block">
          by <PersonLink person={r.reporter} link={link} guest={r.reporterGuest} />
        </span>
        {r.reporter?.isMinor ? (
          <span className="block font-medium text-warning">Under 18</span>
        ) : null}
        {r.reporterGuest ? (
          <span className="block font-medium text-warning">Guest, age not known</span>
        ) : null}
      </div>
      <div className="min-w-0">
        <p className="font-medium">{reasonText(r.reason)}</p>
        {r.place ? <p className="text-sm text-text-2">They met here: {r.place}</p> : null}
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
  );
}

function Case({ c, link, canPause }: { c: ReportCase; link: boolean; canPause: boolean }) {
  const id = c.reports[0]!.id;
  // The most serious ones are on the page, then the ones that say something.
  const weight = (r: (typeof c.reports)[number]) =>
    (r.reason === "safety" || r.reporter?.isMinor || r.reporterGuest ? 2 : 0) +
    (r.details || r.excerpt ? 1 : 0);
  const byWeight = c.reports.toSorted((a, b) => weight(b) - weight(a));
  const [shown, more] = [byWeight.slice(0, REPORTS_SHOWN), byWeight.slice(REPORTS_SHOWN)];
  const reporters = new Set(
    c.reports.map((r) => r.reporterId ?? `guest:${r.reporterGuest ?? r.id}`),
  ).size;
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
    <li>
      <article
        aria-labelledby={`case-${id}`}
        className="overflow-hidden rounded-lg border border-border"
      >
        <header className="flex items-center gap-3.5 border-b border-border-subtle bg-surface px-5 py-3.5">
          {c.person ? <Avatar id={c.person.id} name={c.person.name} size={40} /> : null}
          <div className="min-w-0 flex-1">
            <h2 id={`case-${id}`} className="text-[1.0625rem] font-semibold">
              <PersonLink person={c.person} link={link} guest={c.reports[0]!.targetGuest} />
            </h2>
            <p className="text-sm text-text-2">
              {facts.join(", ")}
              {c.person ? (
                <>
                  , joined <When date={c.person.createdAt} day />
                </>
              ) : null}
            </p>
          </div>
          {!c.decided && c.first ? (
            <span className="text-sm font-medium">
              <Status tone="bad">Urgent</Status>
            </span>
          ) : null}
        </header>
        <div className="grid xl:grid-cols-[minmax(0,1fr)_26rem]">
          <div className="min-w-0">
            <ol>
              {shown.map((r) => (
                <Report key={r.id} r={r} link={link} />
              ))}
            </ol>
            {more.length > 0 ? (
              <details className="border-t border-border-subtle">
                <summary className="cursor-pointer px-5 py-3 font-medium hover:bg-surface">
                  {more.length === 1 ? "1 more report" : `${more.length} more reports`}
                </summary>
                <ol className="border-t border-border-subtle">
                  {more.map((r) => (
                    <Report key={r.id} r={r} link={link} />
                  ))}
                </ol>
              </details>
            ) : null}
          </div>
          <div className="border-border-subtle px-5 py-4 max-xl:border-t xl:border-l">
            <CaseDecision
              caseId={id}
              reportIds={c.reports.map((r) => r.id)}
              name={c.person?.name ?? null}
              canPause={canPause && c.person !== null}
              paused={c.person?.status === "suspended"}
              gone={c.person === null}
              decided={c.decided}
            />
          </div>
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
  const { show, page } = await searchParams;
  const closed = show === "closed";
  const can = (a: Parameters<typeof canStaff>[1]) => canStaff(staff.role, a).allowed;
  const link = can("view_user_detail");

  return (
    <>
      <PageTitle title="Reports">
        You see only what the person reporting chose to share, never the rest of a conversation.
      </PageTitle>
      <Tabs
        label="Reports"
        tabs={[
          { href: "/admin/reports", label: "To decide", on: !closed },
          { href: "/admin/reports?show=closed", label: "Decided", on: closed },
        ]}
      />
      {closed ? (
        <Closed link={link} page={Number(page) || 1} />
      ) : (
        <Open link={link} canPause={can("suspend_account")} page={Number(page) || 1} />
      )}
    </>
  );
}

async function Open(props: { link: boolean; canPause: boolean; page: number }) {
  const cases = await openCases({ settled: true });
  if (cases.length === 0) {
    return <Empty>Nobody has been reported. New reports appear here and are emailed to you.</Empty>;
  }
  const pages = Math.ceil(cases.length / CASES);
  const page = Math.min(Math.max(1, Math.floor(props.page)), pages);
  return (
    <>
      <ol className="space-y-6">
        {cases.slice((page - 1) * CASES, page * CASES).map((c) => (
          <Case key={c.reports[0]!.id} c={c} link={props.link} canPause={props.canPause} />
        ))}
      </ol>
      <Pages
        page={page}
        pages={pages}
        link={(n) => `/admin/reports?page=${n}`}
        words={["Previous", "Next"]}
      />
    </>
  );
}

async function Closed({ link, page: asked }: { link: boolean; page: number }) {
  const { reports, page, pages } = await closedReports(asked);
  if (reports.length === 0) return <Empty>Nothing decided yet.</Empty>;
  return (
    <>
      <Table head={["About", "Reason", "Decision", "Decided", ""]} label="Decided reports">
        {reports.map((r) => (
          <tr key={r.id}>
            <td>
              <PersonLink person={r.target} link={link} guest={r.targetGuest} />
            </td>
            <td>
              {reasonText(r.reason)}
              {r.details ? (
                <span className="block max-w-sm break-words text-text-2">{r.details}</span>
              ) : null}
            </td>
            <td>
              {OUTCOMES[r.outcome ?? ""] ?? "Closed"}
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
                small
                className="max-md:mt-2"
              >
                <input type="hidden" name="report" value={r.id} />
              </ActionForm>
            </td>
          </tr>
        ))}
      </Table>
      <Pages page={page} pages={pages} link={(n) => `/admin/reports?show=closed&page=${n}`} />
    </>
  );
}
