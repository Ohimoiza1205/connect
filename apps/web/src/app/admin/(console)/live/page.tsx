import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { endMeetingAsStaff } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { ReasonField } from "@/components/admin/fields";
import { LiveRefresh } from "@/components/admin/live-refresh";
import { PageTitle, Table, When } from "@/components/admin/ui";
import { requireStaff } from "@/server/admin/staff-auth";
import { auditView } from "@/server/audit";
import { brakeOn } from "@/server/brakes";
import { liveMeetings, STAFF_CLOSE_HOURS } from "@/server/ops/operations";
import { canStaff } from "@/server/policy/staff";

export const metadata: Metadata = { title: "Live calls" };

const KIND: Record<string, string> = { call: "Direct call", class: "Class meeting" };

export default async function LivePage() {
  const staff = await requireStaff("view_operations");
  const can = (a: Parameters<typeof canStaff>[1]) => canStaff(staff.role, a).allowed;
  await auditView("admin_viewed_live", staff.id, await headers());
  const [live, guestsPaused] = await Promise.all([liveMeetings(), brakeOn("guests")]);
  const people = live?.reduce((n, m) => n + m.participants, 0) ?? 0;
  return (
    <>
      <LiveRefresh seconds={30} />
      <PageTitle title="Live calls">
        {live === null
          ? "The video call server is not set up or did not answer, so this is unknown right now."
          : live.length === 0
            ? "Nobody is in a call right now."
            : `${people} ${people === 1 ? "person" : "people"} in ${live.length} ${live.length === 1 ? "call" : "calls"}. You cannot join or listen from here.`}
      </PageTitle>
      {can("pull_brakes") ? (
        <p className="mb-6 border-l-4 border-border pl-4">
          {guestsPaused ? (
            <>
              Guests are paused: only people with an account can join.{" "}
              <Link href="/admin/brakes" className="font-medium underline">
                Let them in again
              </Link>
            </>
          ) : (
            <>
              Strangers getting into calls?{" "}
              <Link href="/admin/brakes" className="font-medium underline">
                Keep new guests out everywhere
              </Link>
              , then end the calls they are in.
            </>
          )}
        </p>
      ) : null}
      {live && live.length > 0 ? (
        <Table head={["Host", "Kind", "People", "Started", "Recording", ""]} label="Live meetings">
          {live.map((m) => (
            <tr key={m.id}>
              <td>
                {can("view_user_detail") ? (
                  <Link
                    href={`/admin/users/${m.hostId}`}
                    className="underline decoration-border-strong"
                  >
                    {m.hostName}
                  </Link>
                ) : (
                  <span className="font-mono text-xs">{m.hostId}</span>
                )}
                <span className="block text-text-2">
                  Code ends in <span className="font-mono text-xs">{m.codeEnd}</span>
                </span>
              </td>
              <td>{KIND[m.kind] ?? "Meeting"}</td>
              <td className="tabular-nums">
                {m.participants}
                {m.rooms > 1 ? ` in ${m.rooms} rooms` : ""}
              </td>
              <td>
                <When date={m.startedAt} />
              </td>
              <td>{m.recording ? "Yes" : "No"}</td>
              <td>
                {can("end_meeting") ? (
                  <details>
                    <summary className="cursor-pointer text-danger max-md:py-2">
                      End meeting
                    </summary>
                    <ActionForm
                      action={endMeetingAsStaff}
                      submitLabel="End for everyone"
                      variant="danger"
                      className="mt-3 w-64 space-y-3"
                    >
                      <input type="hidden" name="meetingId" value={m.id} />
                      <ReasonField id={`reason-end-${m.id}`} />
                    </ActionForm>
                  </details>
                ) : null}
              </td>
            </tr>
          ))}
        </Table>
      ) : null}
      <p className="mt-6 max-w-prose text-sm text-text-2">
        End a call only in an emergency, such as abuse going on in it. Everyone leaves every room at
        once, and nobody, the host included, can open that link for {STAFF_CLOSE_HOURS} hours. They
        can still start another call: to stop that too, open the host and pause the account.
      </p>
    </>
  );
}
