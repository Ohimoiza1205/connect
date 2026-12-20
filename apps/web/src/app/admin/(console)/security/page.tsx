import type { Metadata } from "next";
import { ACTION_LABEL, PageTitle, Section, Stat, Table, When } from "@/components/admin/ui";
import { deviceName } from "@/lib/device";
import { namesFor, securitySummary } from "@/server/admin/queries";
import { requireStaff } from "@/server/admin/staff-auth";

export const metadata: Metadata = { title: "Security" };

export default async function SecurityPage() {
  await requireStaff("view_security");
  const s = await securitySummary();
  const names = await namesFor(s.recent.map((r) => r.actorId));
  return (
    <>
      <PageTitle title="Security">
        Staff sign-ins and refused access in the last 7 days, and who is signed in to Admin now.
      </PageTitle>
      <div className="grid grid-cols-2 gap-6 lg:grid-cols-3">
        <Stat label="Failed staff sign-ins" value={s.failed} />
        <Stat label="Staff sign-ins" value={s.staffSignIns} />
        <Stat label="Refused page or action" value={s.denied} />
      </div>
      <Section title="Signed in to Admin now">
        <Table head={["Who", "Device", "Network", "Signed in", "Last active"]}>
          {s.sessions.map((x) => (
            <tr key={x.id}>
              <td>{x.staff.name}</td>
              <td>{deviceName(x.userAgent)}</td>
              <td className="font-mono text-xs">{x.ipPrefix ?? "Unknown"}</td>
              <td>
                <When date={x.createdAt} />
              </td>
              <td>
                <When date={x.lastSeenAt} />
              </td>
            </tr>
          ))}
        </Table>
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
