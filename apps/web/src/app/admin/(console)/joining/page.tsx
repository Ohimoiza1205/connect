import type { Metadata } from "next";
import Link from "next/link";
import { invitePeopleAction, setInviteOnlyAction, uninviteAction } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { FRAME, Notice, PageTitle, Section, SETTING_ROW, Table, When } from "@/components/admin/ui";
import { Field } from "@/components/auth/parts";
import { inviteOnly } from "@/server/admission";
import { MAX_ADDRESSES, SIGNUP_INVITE_DAYS, signupInvites } from "@/server/admin/joining";
import { requireStaff } from "@/server/admin/staff-auth";
import { brakeOn } from "@/server/brakes";

export const metadata: Metadata = { title: "Who can join" };

/** Who may make an account, and the addresses the owner invited (D-072). */
export default async function JoiningPage() {
  await requireStaff("admit_people");
  const [only, paused, list] = await Promise.all([
    inviteOnly(),
    brakeOn("signups"),
    signupInvites(),
  ]);
  const invited = (
    <Section title={`Invited, not here yet (${list.length})`}>
      <Table head={["Address", "Added", "Email", ""]} label="Invited, not here yet">
        {list.map((i) => (
          <tr key={i.id}>
            <td className="wrap-anywhere">{i.email}</td>
            <td>
              <When date={i.createdAt} day />
            </td>
            <td>
              {i.problem ??
                (i.emailedAt ? (
                  <>
                    Sent <When date={i.emailedAt} day />
                  </>
                ) : (
                  "Not written to"
                ))}
            </td>
            <td>
              <ActionForm
                action={uninviteAction}
                submitLabel="Remove"
                describes={i.email}
                variant="ghost"
                small
              >
                <input type="hidden" name="id" value={i.id} />
              </ActionForm>
            </td>
          </tr>
        ))}
      </Table>
      <p className="mt-3 text-sm text-text-2">
        Someone leaves this list once their account is ready, and is then under{" "}
        <Link href="/admin/users" className="font-medium text-accent underline">
          People
        </Link>
        . After {SIGNUP_INVITE_DAYS} days an unused invitation ends.
      </p>
    </Section>
  );
  return (
    <>
      <PageTitle title="Who can join">
        Who can make an account. People who have one, and guests in a meeting, are not affected.
      </PageTitle>
      {paused ? (
        <Notice role="status">
          New accounts are paused, so nobody can join now, invited or not.{" "}
          <Link href="/admin/brakes" className="font-medium underline">
            Pause features
          </Link>
        </Notice>
      ) : null}
      <div className={`${FRAME} max-w-5xl`}>
        <div className={SETTING_ROW}>
          <div>
            <h2 className="text-[1.0625rem] font-semibold">
              {only ? "By invitation" : "Open to everyone"}
            </h2>
            <p className="mt-1.5 max-w-prose text-sm text-text-2">
              {only
                ? "The people you invite here can make an account, and people a member invites by email to a class or a meeting. A class code or a link alone is not enough."
                : "Whoever finds this website can make an account. For a private test, let in only invited people."}
            </p>
          </div>
          <ActionForm
            key={String(only)}
            action={setInviteOnlyAction}
            submitLabel={only ? "Open to everyone" : "Let in only invited people"}
            variant={only ? "secondary" : "primary"}
          >
            <input type="hidden" name="on" value={only ? "0" : "1"} />
          </ActionForm>
        </div>
      </div>
      {list.length > 0 ? invited : null}
      <Section title="Invite people">
        <ActionForm
          action={invitePeopleAction}
          submitLabel="Add to the list"
          className="max-w-xl space-y-4"
        >
          <Field
            label="Email addresses"
            htmlFor="emails"
            hint={`One on each line, or with commas. Up to ${MAX_ADDRESSES} at a time.`}
          >
            <textarea
              id="emails"
              name="emails"
              required
              rows={4}
              maxLength={20_000}
              autoComplete="off"
              spellCheck={false}
              className="w-full rounded-[10px] border border-border-strong bg-raised px-3.5 py-2.5 text-base outline-none focus:border-accent focus:ring-3 focus:ring-accent/20"
            />
          </Field>
          <label className="flex min-h-11 items-center gap-3">
            <input type="checkbox" name="write" defaultChecked className="size-5 accent-accent" />
            Send each of them an email with your name and the link
          </label>
        </ActionForm>
      </Section>
    </>
  );
}
