import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { reopenReportsAction } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { CaseDecision } from "@/components/admin/case-decision";
import { Empty, PageTitle, Pages, statusLabel, Table, When } from "@/components/admin/ui";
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
    <Link href={`/admin/users/${person.id}`} className="underline decoration-border-strong">
      {person.name}
    </Link>
  );
}

function Report({ r, link }: { r: ReportCase["reports"][number]; link: boolean }) {
  return (
    <li className="grid gap-x-6 gap-y-1 sm:grid-cols-[11rem_minmax(0,1fr)]">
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
    <li className="border-t border-border py-8 first:border-t-0 first:pt-0">
      <article aria-labelledby={`case-${id}`} className={c.decided ? "text-text-2" : undefined}>
        <h2 id={`case-${id}`} className="text-xl font-semibold text-text">
          <PersonLink person={c.person} link={link} guest={c.reports[0]!.targetGuest} />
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
          {shown.map((r) => (
            <Report key={r.id} r={r} link={link} />
          ))}
        </ol>
        {more.length > 0 ? (
          <details className="mt-5">
            <summary className="w-fit cursor-pointer font-medium underline decoration-border-strong sm:ml-[12.5rem]">
              {more.length === 1 ? "1 more report" : `${more.length} more reports`}
            </summary>
            <ol className="mt-5 space-y-5">
              {more.map((r) => (
                <Report key={r.id} r={r} link={link} />
              ))}
            </ol>
          </details>
        ) : null}
        <div className="mt-6 sm:pl-[12.5rem]">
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
      <ol>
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
