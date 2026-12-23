import type { Metadata } from "next";
import { ACTION_LABEL, PageTitle, Section, Table, When } from "@/components/admin/ui";
import { signOutOtherStaffSessions } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { deviceName } from "@/lib/device";
import { namesFor, securitySummary } from "@/server/admin/queries";
import { requireStaff } from "@/server/admin/staff-auth";

export const metadata: Metadata = { title: "Security" };

export default async function SecurityPage() {
  const staff = await requireStaff("view_security");
  const s = await securitySummary();
  const names = await namesFor(s.recent.map((r) => r.actorId));
  return (
    <>
      <PageTitle title="Security">
        {s.failed === 0
          ? "Nobody failed to sign in to Admin in the last 7 days."
          : `${s.failed} failed Admin ${s.failed === 1 ? "sign-in" : "sign-ins"} in the last 7 days, and ${s.staffSignIns} that worked.`}{" "}
        {s.denied > 0
          ? `${s.denied} ${s.denied === 1 ? "page or action was" : "pages or actions were"} refused.`
          : ""}
      </PageTitle>
      <Section title="Signed in to Admin now">
        <Table head={["Who", "Device", "Network", "Signed in", "Last active", ""]}>
          {s.sessions.map((x) => (
            <tr key={x.id}>
              <td className="font-medium">
                {x.staff.name}
                {x.id === staff.sessionId ? (
                  <span className="font-normal text-text-2"> (this device)</span>
                ) : null}
              </td>
              <td>{deviceName(x.userAgent)}</td>
              <td className="font-mono text-xs">{x.ipPrefix ?? "Unknown"}</td>
              <td>
                <When date={x.createdAt} />
              </td>
              <td>
                <When date={x.lastSeenAt} />
              </td>
              <td>
                {x.staffId === staff.id && x.id !== staff.sessionId ? (
                  <ActionForm
                    action={signOutOtherStaffSessions}
                    submitLabel="Sign out"
                    variant="secondary"
                    small
                  >
                    <input type="hidden" name="session" value={x.id} />
                  </ActionForm>
                ) : null}
              </td>
            </tr>
          ))}
        </Table>
        {s.sessions.filter((x) => x.staffId === staff.id).length > 2 ? (
          <div className="mt-4">
            <ActionForm
              action={signOutOtherStaffSessions}
              submitLabel="Sign out all my other devices"
              variant="secondary"
            />
          </div>
        ) : null}
        <p className="mt-3 max-w-3xl text-sm text-text-2">
          Lost a phone or laptop? Sign it out here. If the authenticator was on it, set up a new one
          as well: on the server, as described in docs/RUNBOOKS.md, section 11.
        </p>
      </Section>
      <Section title="Recent staff security events">
        <Table head={["When", "Event", "Staff", "Network"]}>
          {s.recent.map((r) => (
            <tr key={r.id}>
              <td>
                <When date={r.createdAt} />
              </td>
              <td>{ACTION_LABEL[r.action] ?? r.action}</td>
              <td>{(r.actorId && names.get(r.actorId)) ?? "Unknown address"}</td>
              <td className="font-mono text-xs">{r.ipPrefix ?? ""}</td>
            </tr>
          ))}
        </Table>
      </Section>
    </>
  );
}
