import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { accountAction } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { ReasonField, TotpField } from "@/components/admin/fields";
import { ACTION_LABEL, PageTitle, Section, statusLabel, Table, When } from "@/components/admin/ui";
import { deviceName } from "@/lib/device";
import { getUserDetail, userHistory } from "@/server/admin/queries";
import { reportsAbout } from "@/server/admin/reports";
import { requireStaff } from "@/server/admin/staff-auth";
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
  const [history, reports] = await Promise.all([
    full ? userHistory(user.id) : [],
    can("handle_reports") ? reportsAbout(user.id) : null,
  ]);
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
      <dl>
        <Row label="Email">{user.email}</Row>
        <Row label="Status">{statusLabel(user.status, user.deletionRequestedAt)}</Row>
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
        </Row>
        <Row label="Email verified">{user.emailVerified ? "Yes" : "No"}</Row>
        <Row label="Signs in with">{google ? "Google or email code" : "Email code"}</Row>
        {full ? (
          <>
            <Row label="Finished sign-up">
              <When date={user.onboardedAt} />
            </Row>
            <Row label="Under 18">{user.isMinor ? "Yes (stricter defaults)" : "No"}</Row>
            <Row label="Time zone">{user.timeZone ?? "Not set"}</Row>
            <Row label="Account ID">
              <span className="font-mono text-xs">{user.id}</span>
            </Row>
          </>
        ) : null}
        {user.deletionRequestedAt ? (
          <Row label="Deletion requested">
            <When date={user.deletionRequestedAt} />
          </Row>
        ) : null}
      </dl>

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

      {can("suspend_account") || can("force_sign_out") || can("mark_for_deletion") ? (
        <Section title="Account actions" id="actions">
          <p className="mb-6 max-w-2xl text-sm text-text-2">
            Each action needs a reason and is written to the audit log. Permanent deletion is not
            available here: marked accounts are deleted after the 30-day grace period.
          </p>
          <div className="grid gap-8 lg:grid-cols-2">
            {can("suspend_account") ? (
              <div>
                <h3 className="mb-3 font-medium">
                  {user.status === "suspended" ? "Reactivate" : "Pause account"}
                </h3>
                <ActionForm
                  action={accountAction}
                  submitLabel={user.status === "suspended" ? "Reactivate" : "Pause account"}
                  variant={user.status === "suspended" ? "primary" : "danger"}
                >
                  <input type="hidden" name="userId" value={user.id} />
                  <input
                    type="hidden"
                    name="action"
                    value={user.status === "suspended" ? "reactivate" : "suspend"}
                  />
                  <ReasonField id="reason-suspend" />
                </ActionForm>
              </div>
            ) : null}
            {can("force_sign_out") ? (
              <div>
                <h3 className="mb-3 font-medium">Sign out everywhere</h3>
                <ActionForm
                  action={accountAction}
                  submitLabel="Sign out everywhere"
                  variant="secondary"
                >
                  <input type="hidden" name="userId" value={user.id} />
                  <input type="hidden" name="action" value="sign_out" />
                  <ReasonField id="reason-signout" />
                </ActionForm>
              </div>
            ) : null}
            {can("mark_for_deletion") && user.deletionRequestedAt && user.deletionByStaff ? (
              <div>
                <h3 className="mb-3 font-medium">Stop the deletion</h3>
                <ActionForm action={accountAction} submitLabel="Keep the account" variant="primary">
                  <input type="hidden" name="userId" value={user.id} />
                  <input type="hidden" name="action" value="cancel_deletion" />
                  <ReasonField id="reason-keep" />
                </ActionForm>
              </div>
            ) : null}
            {can("mark_for_deletion") && !user.deletionRequestedAt ? (
              <div>
                <h3 className="mb-3 font-medium">Mark for deletion</h3>
                <ActionForm action={accountAction} submitLabel="Mark for deletion" variant="danger">
                  <input type="hidden" name="userId" value={user.id} />
                  <input type="hidden" name="action" value="mark_for_deletion" />
                  <ReasonField id="reason-delete" />
                  <TotpField id="totp-delete" />
                </ActionForm>
              </div>
            ) : null}
          </div>
        </Section>
      ) : null}
    </>
  );
}
