import type { Metadata } from "next";
import { changeStaffRole, inviteStaff, removeStaff, revokeInvite } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { TotpField } from "@/components/admin/fields";
import { PageTitle, Section, When } from "@/components/admin/ui";
import { Field, Select, TextInput } from "@/components/auth/parts";
import { Button } from "@/components/ui/button";
import { STAFF_INVITES_ENABLED } from "@/server/admin/constants";
import { requireStaff } from "@/server/admin/staff-auth";
import { db } from "@/server/db";
import { STAFF_ROLE_NAMES, STAFF_ROLES, type StaffRole } from "@/server/policy/staff";

export const metadata: Metadata = { title: "Staff" };

function RoleSelect({ id, value }: { id: string; value?: string }) {
  return (
    <Select id={id} name="role" defaultValue={value ?? "support"}>
      {STAFF_ROLES.map((r) => (
        <option key={r} value={r}>
          {STAFF_ROLE_NAMES[r]}
        </option>
      ))}
    </Select>
  );
}

export default async function StaffPage() {
  const me = await requireStaff("manage_staff");
  const [team, invites] = await Promise.all([
    db().staffMember.findMany({
      where: { removedAt: null },
      select: { id: true, name: true, email: true, role: true, createdAt: true },
      orderBy: { createdAt: "asc" },
    }),
    db().staffInvite.findMany({
      where: { acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } },
      select: { id: true, email: true, role: true, expiresAt: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  return (
    <>
      <PageTitle title="Staff">
        Everyone with access to Connect Admin. Changes need a fresh authenticator code, and a
        changed or removed person is signed out at once.
      </PageTitle>
      <div className="space-y-8">
        {team.map((s) => (
          <section
            key={s.id}
            aria-labelledby={`staff-${s.id}`}
            className="border-t border-border-subtle pt-4"
          >
            <h2 id={`staff-${s.id}`} className="font-semibold">
              {s.name}
              {s.id === me.id ? " (you)" : ""}
            </h2>
            <p className="mb-4 text-sm text-text-2">
              {s.email}, {STAFF_ROLE_NAMES[s.role as StaffRole] ?? s.role}, joined{" "}
              <When date={s.createdAt} />
            </p>
            {team.filter((o) => o.role === "owner").length === 1 && s.role === "owner" ? (
              <p className="max-w-prose text-sm text-text-2">
                The only owner, so this role cannot be changed or removed here.
              </p>
            ) : (
              <details>
                <summary className="cursor-pointer text-sm text-accent underline">
                  Change role or remove
                </summary>
                <div className="mt-4 grid gap-8 lg:grid-cols-2">
                  <ActionForm
                    action={changeStaffRole}
                    submitLabel="Change role"
                    variant="secondary"
                  >
                    <input type="hidden" name="id" value={s.id} />
                    <Field label="Role" htmlFor={`role-${s.id}`}>
                      <RoleSelect id={`role-${s.id}`} value={s.role} />
                    </Field>
                    <TotpField id={`totp-role-${s.id}`} />
                  </ActionForm>
                  <ActionForm action={removeStaff} submitLabel="Remove from team" variant="danger">
                    <input type="hidden" name="id" value={s.id} />
                    <TotpField id={`totp-remove-${s.id}`} />
                  </ActionForm>
                </div>
              </details>
            )}
          </section>
        ))}
      </div>
      {STAFF_INVITES_ENABLED ? (
        <Section title="Invite someone">
          <ActionForm
            action={inviteStaff}
            submitLabel="Send invitation"
            className="max-w-md space-y-4"
          >
            <Field label="Their email" htmlFor="invite-email">
              <TextInput id="invite-email" name="email" type="email" required />
            </Field>
            <Field label="Role" htmlFor="invite-role">
              <RoleSelect id="invite-role" />
            </Field>
            <TotpField id="totp-invite" />
          </ActionForm>
        </Section>
      ) : (
        <Section title="Who can use Admin">
          <p className="max-w-2xl text-sm text-text-2">
            Connect Admin is limited to the owner. Inviting other staff is switched off.
          </p>
        </Section>
      )}
      {invites.length > 0 ? (
        <Section title="Invitations not yet accepted">
          <ul className="space-y-2 text-sm">
            {invites.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center gap-3">
                <span>
                  {i.email} as {STAFF_ROLE_NAMES[i.role as StaffRole] ?? i.role}, expires{" "}
                  <When date={i.expiresAt} />
                </span>
                <form action={revokeInvite}>
                  <input type="hidden" name="id" value={i.id} />
                  <Button type="submit" variant="ghost" size="sm">
                    Cancel invitation
                  </Button>
                </form>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
    </>
  );
}
