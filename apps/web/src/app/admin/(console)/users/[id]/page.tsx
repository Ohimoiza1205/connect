import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { accountAction } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { ReasonField, TotpField } from "@/components/admin/fields";
import { ACTION_LABEL, PageTitle, Section, statusLabel, Table, When } from "@/components/admin/ui";
import { serverEnv } from "@/lib/env";
import { deviceName } from "@/lib/device";
import { getUserDetail, userHistory } from "@/server/admin/queries";
import { reportsAbout } from "@/server/admin/reports";
import { requireStaff } from "@/server/admin/staff-auth";
import { DELETION_GRACE_DAYS, WITHDRAWN_DAYS } from "@/server/account";
import { lastEmailsTo } from "@/server/email/history";
import { auditFirst } from "@/server/audit";
import { canStaff } from "@/server/policy/staff";

export const metadata: Metadata = { title: "Account" };

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[10rem_minmax(0,1fr)] gap-3 border-b border-border-subtle py-2 text-sm">
      <dt className="text-text-2">{label}</dt>
      <dd className="break-words">{children}</dd>
    </div>
  );
}

/** One thing to do. Closed until picked, so the page is not a wall of forms. One is open at a time. */
function Act({
  title,
  about,
  children,
}: {
  title: string;
  about: string;
  children: React.ReactNode;
}) {
  return (
    <details name="act" className="group border-t border-border-subtle">
      <summary className="flex cursor-pointer list-none items-baseline gap-3 py-3 hover:bg-surface [&::-webkit-details-marker]:hidden">
        <span aria-hidden className="w-3 text-muted transition-transform group-open:rotate-90">
          ›
        </span>
        <span>
          <span className="font-medium">{title}</span>
          <span className="block text-sm text-text-2">{about}</span>
        </span>
      </summary>
      <div className="max-w-xl pt-1 pb-6 pl-6">{children}</div>
    </details>
  );
}

export default async function UserDetailPage({ params }: PageProps<"/admin/users/[id]">) {
  const staff = await requireStaff("view_user_detail");
  const { id } = await params;
  const user = await getUserDetail(id);
  if (!user) notFound();
  // Every look at a person's record is logged (ADM-AC-06).
  await auditFirst("admin_viewed_user", {
    actorKind: "staff",
    actorId: staff.id,
    targetId: user.id,
    headers: await headers(),
  });
  const can = (a: Parameters<typeof canStaff>[1]) => canStaff(staff.role, a).allowed;
  // Support agents see a limited profile (USER_ROLES.md section 3).
  const full = staff.role !== "support";
  const [history, emails, reports] = await Promise.all([
    full ? userHistory(user.id) : [],
    full ? lastEmailsTo(user.email) : [],
    can("handle_reports") ? reportsAbout(user.id) : null,
  ]);
  const paused = user.status === "suspended";
  const erased = user.deletionRequestedAt
    ? new Date(user.deletionRequestedAt.getTime() + DELETION_GRACE_DAYS * 86_400_000)
    : null;
  const approval = user.guardianRequests.find((r) => r.decision === "approved");
  const answered = user.guardianRequests.some(
    (r) => r.decision === "approved" || r.decision === "declined",
  );
  const google = user.accounts.some((a) => a.providerId === "google");

  return (
    <>
      <p className="mb-4 text-sm">
        <Link href="/admin/users" className="text-accent underline">
          People
        </Link>
      </p>
      <PageTitle title={user.name || "(no name yet)"}>
        Account details only. Calls, classes, boards and messages are never shown in Admin.
      </PageTitle>
      {erased ? (
        <p className="mb-6 border-l-4 border-danger pl-4">
          <span className="font-medium">
            This account will be erased on <When date={erased} day />.
          </span>{" "}
          <span className="text-text-2">
            {user.deletionByStaff ? "Started in Admin" : "They asked for it themselves"} on{" "}
            <When date={user.deletionRequestedAt} day />.
          </span>
        </p>
      ) : null}
      <dl>
        <Row label="Email">
          {user.email}
          {user.emailVerified ? "" : " (never confirmed)"}
        </Row>
        <Row label="Status">
          {statusLabel(user.status, null)}
          {full && user.isMinor ? ", under 18" : ""}
        </Row>
        {full && user.guardianWithdrawnAt ? (
          <Row label="Parent">
            Took back permission. Erased on{" "}
            <When
              date={new Date(user.guardianWithdrawnAt.getTime() + WITHDRAWN_DAYS * 86_400_000)}
              day
            />{" "}
            unless they give it again.
          </Row>
        ) : null}
        {reports && reports.open + reports.closed > 0 ? (
          <Row label="Reports about them">
            {reports.open > 0 ? (
              <Link href="/admin/reports" className="font-medium text-danger underline">
                {reports.open} to decide
              </Link>
            ) : null}
            {reports.open > 0 && reports.closed > 0 ? ", " : ""}
            {reports.closed > 0 ? `${reports.closed} decided` : ""}
          </Row>
        ) : null}
        <Row label="Joined">
          <When date={user.createdAt} />
          {user.onboardedAt ? "" : ", sign-up not finished"}
        </Row>
        <Row label="Signs in with">{google ? "Google or email code" : "Email code"}</Row>
        {full ? (
          <>
            <Row label="Time zone">{user.timeZone ?? "Not set"}</Row>
            <Row label="Account ID">
              <span className="font-mono text-xs">{user.id}</span>
            </Row>
          </>
        ) : null}
      </dl>

      <Section title="What you can do" id="actions">
        <div className="border-b border-border-subtle">
          {can("suspend_account") ? (
            <Act
              title={paused ? "Let them back in" : "Pause the account"}
              about={
                paused
                  ? "They can sign in and use Connect again."
                  : "Signs them out and keeps them out until you end it. Nothing is deleted."
              }
            >
              <ActionForm
                key={user.status}
                action={accountAction}
                submitLabel={paused ? "End the pause" : "Pause account"}
                variant={paused ? "primary" : "danger"}
              >
                <input type="hidden" name="userId" value={user.id} />
                <input type="hidden" name="what" value={paused ? "reactivate" : "suspend"} />
                <ReasonField id="reason-suspend" />
              </ActionForm>
            </Act>
          ) : null}
          {can("force_sign_out") ? (
            <Act
              title="Sign them out everywhere"
              about="For a lost phone or a shared computer. They can sign in again."
            >
              <ActionForm
                action={accountAction}
                submitLabel="Sign out everywhere"
                variant="secondary"
              >
                <input type="hidden" name="userId" value={user.id} />
                <input type="hidden" name="what" value="sign_out" />
                <ReasonField id="reason-signout" />
              </ActionForm>
            </Act>
          ) : null}
          {can("suspend_account") && full && approval && !user.guardianWithdrawnAt ? (
            <Act
              title={approval.closedAt ? "Open the parent page again" : "Close the parent page"}
              about={
                approval.closedAt
                  ? "The parent who approved this account cannot see it now."
                  : "For a child who is afraid of the parent who approved the account."
              }
            >
              <ActionForm
                key={approval.closedAt ? "closed" : "open"}
                action={accountAction}
                submitLabel={approval.closedAt ? "Open it again" : "Close it"}
                variant="secondary"
              >
                <p className="max-w-prose">
                  {approval.closedAt
                    ? "They can see the classes and teachers again, and take their permission back."
                    : "They can no longer see the classes and teachers, or take their permission back. The account stays on. Ask a lawyer when a parent objects."}
                </p>
                <input type="hidden" name="userId" value={user.id} />
                <input
                  type="hidden"
                  name="what"
                  value={approval.closedAt ? "open_parent" : "close_parent"}
                />
                <ReasonField id="reason-parent" />
              </ActionForm>
            </Act>
          ) : null}
          {can("suspend_account") && full && answered ? (
            <Act
              title="Ask for another parent"
              about="When the wrong person answered, or to stop a deletion that a parent started."
            >
              <ActionForm
                action={accountAction}
                submitLabel="Ask for another parent"
                variant="danger"
              >
                <p className="max-w-prose">
                  {user.guardianWithdrawnAt ? "The deletion stops. " : ""}
                  The account closes now and nothing in it is deleted. The child is asked for the
                  address of another parent or guardian, who has 30 days to say yes. The first
                  parent gets no email and cannot be asked again.
                </p>
                <input type="hidden" name="userId" value={user.id} />
                <input type="hidden" name="what" value="replace_parent" />
                <ReasonField id="reason-replace" />
              </ActionForm>
            </Act>
          ) : null}
          <Act
            title="Answer someone who asks for their data"
            about="They, or a parent, can ask what Connect has. You never need to open it for them."
          >
            <div className="max-w-prose space-y-3">
              <p>
                Answer only when they write from {user.email}. To anyone else, a parent included, do
                not say that there is an account: ask them to write from that address, or together
                with the person. In doubt, ask a lawyer. The law gives you a month.
              </p>
              <p>You can copy this:</p>
              <blockquote className="rounded-md bg-surface px-4 py-3">
                You can download everything Connect has about you. Sign in, open Settings, then
                Privacy, and press Download my data. You get one file with your account details,
                meetings, classes, whiteboards, messages and files. To delete the account, use the
                same page. Tell us if you would rather have us do it.
              </blockquote>
              <p>
                A parent who gave permission for a 12-year-old can use {serverEnv().APP_URL}/parent
                themselves: it shows them the classes, and closes the account.
              </p>
              <p className="text-text-2">
                Deleting comes after downloading: a deletion started here signs them out, and 30
                days later everything is gone.
              </p>
            </div>
          </Act>
          {can("mark_for_deletion") &&
          user.deletionRequestedAt &&
          (user.deletionByStaff || paused) ? (
            <Act title="Stop the deletion" about="The account and everything in it stays.">
              <ActionForm action={accountAction} submitLabel="Keep the account" variant="primary">
                <input type="hidden" name="userId" value={user.id} />
                <input type="hidden" name="what" value="cancel_deletion" />
                <ReasonField id="reason-keep" />
              </ActionForm>
            </Act>
          ) : null}
          {can("mark_for_deletion") && !user.deletionRequestedAt ? (
            <Act
              title="Delete the account"
              about="Signs them out now and erases everything after 30 days. Until then you can stop it."
            >
              <ActionForm action={accountAction} submitLabel="Delete in 30 days" variant="danger">
                <input type="hidden" name="userId" value={user.id} />
                <input type="hidden" name="what" value="mark_for_deletion" />
                <ReasonField id="reason-delete" />
                <TotpField id="totp-delete" />
              </ActionForm>
            </Act>
          ) : null}
        </div>
      </Section>

      {full ? (
        <Section title="Last emails to them">
          {emails.length === 0 ? (
            <p className="max-w-prose text-sm text-text-2">
              None in the last 7 days. If they say that no code arrives, they may use another
              address to sign in.
            </p>
          ) : (
            <>
              <Table head={["Email", "When", "What happened"]} label="Last emails to them">
                {emails.map((e) => (
                  <tr key={e.id}>
                    <td>{e.what}</td>
                    <td>
                      <When date={e.at} />
                    </td>
                    <td className={e.ok ? "text-text-2" : "text-danger"}>{e.result}</td>
                  </tr>
                ))}
              </Table>
              <p className="mt-3 max-w-prose text-sm text-text-2">
                Accepted, but they see nothing? It is most often in the spam folder. What an email
                said is not kept.
              </p>
            </>
          )}
        </Section>
      ) : null}
      {full ? (
        <>
          <Section title="Signed-in devices">
            {user.sessions.length === 0 ? (
              <p className="text-sm text-text-2">Not signed in anywhere.</p>
            ) : (
              <Table head={["Device", "Signed in", "Last active", "Ends"]}>
                {user.sessions.map((s) => (
                  <tr key={s.id}>
                    <td>{deviceName(s.userAgent)}</td>
                    <td>
                      <When date={s.createdAt} />
                    </td>
                    <td>
                      <When date={s.updatedAt} />
                    </td>
                    <td>
                      <When date={s.expiresAt} />
                    </td>
                  </tr>
                ))}
              </Table>
            )}
          </Section>
          <Section title="Policies accepted">
            {user.policyAcceptances.length === 0 ? (
              <p className="text-sm text-text-2">None yet (sign-up not finished).</p>
            ) : (
              <ul className="space-y-1 text-sm">
                {user.policyAcceptances.map((p) => (
                  <li key={`${p.policy}-${p.version}`}>
                    {p.policy} version {p.version}, <When date={p.acceptedAt} />
                  </li>
                ))}
              </ul>
            )}
          </Section>
          {user.guardianRequests.length > 0 ? (
            <Section title="Parent approval">
              <ul className="space-y-1 text-sm">
                {user.guardianRequests.map((g) => (
                  <li key={g.createdAt.toISOString()}>
                    Asked <When date={g.createdAt} />:{" "}
                    {g.decision ?? (g.expiresAt < new Date() ? "expired" : "waiting")}
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}
          <Section title="Account history">
            {history.length === 0 ? (
              <p className="text-sm text-text-2">Nothing recorded yet.</p>
            ) : (
              <Table head={["Event", "When", "By", "Reason"]} label="Account history">
                {history.map((h) => (
                  <tr key={h.id}>
                    <td>{ACTION_LABEL[h.action] ?? h.action}</td>
                    <td>
                      <When date={h.createdAt} />
                    </td>
                    <td>
                      {h.actorKind === "staff"
                        ? "Staff"
                        : h.actorKind === "system"
                          ? "Connect"
                          : "Them"}
                    </td>
                    <td className="max-w-sm break-words">{h.reason}</td>
                  </tr>
                ))}
              </Table>
            )}
            {can("view_audit") ? (
              <p className="mt-3 text-sm">
                <Link href={`/admin/audit?target=${user.id}`} className="text-accent underline">
                  Everything in the audit log
                </Link>
              </p>
            ) : null}
          </Section>
        </>
      ) : null}
    </>
  );
}
