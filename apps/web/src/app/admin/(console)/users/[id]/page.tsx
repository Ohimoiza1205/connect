import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { accountAction } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { ReasonField, TotpField } from "@/components/admin/fields";
import { AdminIcon } from "@/components/admin/icons";
import {
  AccountStatus,
  ACTION_LABEL,
  Empty,
  Fact,
  Facts,
  FRAME,
  Notice,
  Section,
  Status,
  Table,
  When,
} from "@/components/admin/ui";
import { Avatar } from "@/components/app/avatar";
import { serverEnv } from "@/lib/env";
import { deviceName } from "@/lib/device";
import { getUserDetail, userHistory } from "@/server/admin/queries";
import { reportsAbout } from "@/server/admin/reports";
import { requireStaff } from "@/server/admin/staff-auth";
import { DELETION_GRACE_DAYS, WITHDRAWN_DAYS } from "@/server/account";
import { lastEmailsTo } from "@/server/email/history";
import { auditFirst } from "@/server/audit";
import { hasPhoto } from "@/server/photos/service";
import { canStaff } from "@/server/policy/staff";

export const metadata: Metadata = { title: "Account" };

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
    <details name="act" className="group">
      <summary className="flex cursor-pointer list-none items-start gap-2.5 px-4 py-3 hover:bg-surface [&::-webkit-details-marker]:hidden">
        <AdminIcon
          name="next"
          size={18}
          className="mt-0.5 shrink-0 text-text-2 group-open:rotate-90"
        />
        <span>
          <span className="text-[0.9375rem] font-medium">{title}</span>
          <span className="block text-sm text-text-2">{about}</span>
        </span>
      </summary>
      <div className="max-w-xl px-4 pt-1 pb-5">{children}</div>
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
  const [history, emails, reports, photo] = await Promise.all([
    full ? userHistory(user.id) : [],
    full ? lastEmailsTo(user.email) : [],
    can("handle_reports") ? reportsAbout(user.id) : null,
    can("suspend_account") ? hasPhoto(user.id) : false,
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
      <p className="mb-3 text-sm">
        <Link href="/admin/users" className="font-medium text-accent hover:underline">
          People
        </Link>
        <span aria-hidden className="mx-2 text-muted">
          /
        </span>
        <span className="text-text-2">Account</span>
      </p>
      <div className="mb-6 flex items-center gap-4">
        <Avatar id={user.id} name={user.name} size={52} />
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">{user.name || "(no name yet)"}</h1>
          <p className="break-all text-text-2">{user.email}</p>
        </div>
      </div>
      {erased ? (
        <Notice tone="bad">
          <span className="font-medium">
            This account will be erased on <When date={erased} day />.
          </span>{" "}
          <span className="text-text-2">
            {user.deletionByStaff ? "Started in Admin" : "They asked for it themselves"} on{" "}
            <When date={user.deletionRequestedAt} day />.
          </span>
        </Notice>
      ) : null}
      <div className="grid items-start gap-x-8 gap-y-9 xl:grid-cols-[minmax(0,1fr)_25rem] xl:grid-rows-[auto_1fr]">
        <Section title="Account" className="mt-0">
          <Facts>
            <Fact label="Email">
              {user.email}
              {user.emailVerified ? "" : " (never confirmed)"}
            </Fact>
            <Fact label="Status">
              <AccountStatus status={user.status}>
                {full && user.isMinor ? ", under 18" : ""}
              </AccountStatus>
            </Fact>
            {full && user.guardianWithdrawnAt ? (
              <Fact label="Parent">
                Took back permission. Erased on{" "}
                <When
                  date={new Date(user.guardianWithdrawnAt.getTime() + WITHDRAWN_DAYS * 86_400_000)}
                  day
                />{" "}
                unless they give it again.
              </Fact>
            ) : null}
            {reports && reports.open + reports.closed > 0 ? (
              <Fact label="Reports about them">
                {reports.open > 0 ? (
                  <Link href="/admin/reports" className="font-medium text-danger underline">
                    {reports.open} to decide
                  </Link>
                ) : null}
                {reports.open > 0 && reports.closed > 0 ? ", " : ""}
                {reports.closed > 0 ? `${reports.closed} decided` : ""}
              </Fact>
            ) : null}
            <Fact label="Joined">
              <When date={user.createdAt} />
              {user.onboardedAt ? "" : ", sign-up not finished"}
            </Fact>
            <Fact label="Signs in with">{google ? "Google or email code" : "Email code"}</Fact>
            {full ? (
              <>
                <Fact label="Time zone">{user.timeZone ?? "Not set"}</Fact>
                <Fact label="Account ID">
                  <span className="font-mono text-xs">{user.id}</span>
                </Fact>
              </>
            ) : null}
          </Facts>
        </Section>
        <div className="min-w-0 xl:row-span-2">
          <Section title="What you can do" id="actions" className="mt-0">
            <div className={FRAME}>
              {can("suspend_account") ? (
                <Act
                  title={paused ? "Let them back in" : "Pause the account"}
                  about={
                    paused
                      ? "They can sign in and use Connect again."
                      : "Signed out until you end it."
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
                <Act title="Sign them out everywhere" about="They can sign in again.">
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
                <Act title="Ask for another parent" about="If the wrong person answered.">
                  <ActionForm
                    action={accountAction}
                    submitLabel="Ask for another parent"
                    variant="danger"
                  >
                    <p className="max-w-prose">
                      {user.guardianWithdrawnAt ? "The deletion stops. " : ""}
                      The account closes now and nothing in it is deleted. The child is asked for
                      the address of another parent or guardian, who has 30 days to say yes. The
                      first parent gets no email and cannot be asked again.
                    </p>
                    <input type="hidden" name="userId" value={user.id} />
                    <input type="hidden" name="what" value="replace_parent" />
                    <ReasonField id="reason-replace" />
                  </ActionForm>
                </Act>
              ) : null}
              {photo ? (
                <Act title="Remove their photo" about="People see their initials instead.">
                  <ActionForm
                    action={accountAction}
                    submitLabel="Remove the photo"
                    variant="danger"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/admin/users/${user.id}/photo`}
                      alt={`The photo of ${user.name}`}
                      width={128}
                      height={128}
                      loading="lazy"
                      className="rounded-full"
                    />
                    <p>They cannot add another one until you allow it.</p>
                    <input type="hidden" name="userId" value={user.id} />
                    <input type="hidden" name="what" value="remove_photo" />
                    <ReasonField id="reason-photo" />
                  </ActionForm>
                </Act>
              ) : null}
              {can("suspend_account") && user.photoOff ? (
                <Act title="Allow a photo again" about="Staff removed their last one.">
                  <ActionForm
                    action={accountAction}
                    submitLabel="Allow a photo"
                    variant="secondary"
                  >
                    <input type="hidden" name="userId" value={user.id} />
                    <input type="hidden" name="what" value="allow_photo" />
                    <ReasonField id="reason-photo-again" />
                  </ActionForm>
                </Act>
              ) : null}
              <Act title="Answer someone who asks for their data" about="A reply you can copy.">
                <div className="max-w-prose space-y-3">
                  <p>
                    Answer only {user.email}, within a month. To anyone else, a parent included, do
                    not say that there is an account.
                  </p>

                  <blockquote className="rounded-md bg-surface px-4 py-3">
                    You can download everything Connect has about you: sign in, open Settings, then
                    Privacy and data, and press Download my data. You can delete your account on the
                    same page, or ask us to do it.
                  </blockquote>
                  <p>Parents of a 12-year-old can use {serverEnv().APP_URL}/parent.</p>
                </div>
              </Act>
              {can("mark_for_deletion") &&
              user.deletionRequestedAt &&
              (user.deletionByStaff || paused) ? (
                <Act title="Stop the deletion" about="The account and everything in it stays.">
                  <ActionForm
                    action={accountAction}
                    submitLabel="Keep the account"
                    variant="primary"
                  >
                    <input type="hidden" name="userId" value={user.id} />
                    <input type="hidden" name="what" value="cancel_deletion" />
                    <ReasonField id="reason-keep" />
                  </ActionForm>
                </Act>
              ) : null}
              {can("mark_for_deletion") && !user.deletionRequestedAt ? (
                <Act
                  title="Delete the account"
                  about="Erased after 30 days. You can stop it until then."
                >
                  <ActionForm
                    action={accountAction}
                    submitLabel="Delete in 30 days"
                    variant="danger"
                  >
                    <input type="hidden" name="userId" value={user.id} />
                    <input type="hidden" name="what" value="mark_for_deletion" />
                    <ReasonField id="reason-delete" />
                    <TotpField id="totp-delete" />
                  </ActionForm>
                </Act>
              ) : null}
            </div>
          </Section>
        </div>
        <div className="min-w-0 [&>section:first-child]:mt-0">
          {full ? (
            <Section title="Last emails to them">
              {emails.length === 0 ? (
                <Empty>
                  None in the last 7 days. If they say that no code arrives, they may use another
                  address to sign in.
                </Empty>
              ) : (
                <>
                  <Table head={["Email", "When", "What happened"]} label="Last emails to them">
                    {emails.map((e) => (
                      <tr key={e.id}>
                        <td>{e.what}</td>
                        <td>
                          <When date={e.at} />
                        </td>
                        <td>
                          <Status tone={e.ok ? "ok" : "bad"}>{e.result}</Status>
                        </td>
                      </tr>
                    ))}
                  </Table>
                  <p className="mt-3 max-w-prose text-sm text-text-2">
                    Accepted but not seen? Ask them to check spam.
                  </p>
                </>
              )}
            </Section>
          ) : null}
          {full ? (
            <>
              <Section title="Signed-in devices">
                {user.sessions.length === 0 ? (
                  <Empty>Not signed in anywhere.</Empty>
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
                  <Empty>None yet (sign-up not finished).</Empty>
                ) : (
                  <ul className={`${FRAME} text-sm [&>li]:px-4 [&>li]:py-2.5`}>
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
                  <ul className={`${FRAME} text-sm [&>li]:px-4 [&>li]:py-2.5`}>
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
                  <Empty>Nothing recorded yet.</Empty>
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
        </div>
      </div>
    </>
  );
}
