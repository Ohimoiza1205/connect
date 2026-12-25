import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SingleButtonForm } from "@/components/classes/forms";
import { acceptInviteAction } from "@/server/actions/classes";
import { viewInvite } from "@/server/classes/service";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Class invitation" };

/** An emailed class invitation. Accepting needs a press, so mail scanners never accept it. */
export default async function ClassInvitePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ class?: string | string[] }>;
}) {
  const { user } = await requireActiveUser();
  const { token } = await params;
  const { class: classId } = await searchParams;
  const invite = await viewInvite(user, token, typeof classId === "string" ? classId : "");
  // The email is often how people come back to the class.
  if (invite.kind === "member") redirect(`/classes/${invite.classId}`);
  const open = invite.kind === "open" ? invite : null;
  return (
    <div className="max-w-xl space-y-4">
      <h1 className="text-[1.75rem] leading-tight font-semibold tracking-tight wrap-anywhere">
        {open ? `Join ${open.className}` : "Class invitation"}
      </h1>
      {open ? (
        <>
          <p className="wrap-anywhere text-text-2">
            {open.teacher ? `${open.teacher} invited you` : "You are invited"}
            {open.role === "coteacher" ? " as a co-teacher" : ""}. You are signed in as {user.email}
            .
          </p>
          <SingleButtonForm action={acceptInviteAction.bind(null, token)} label="Accept and join" />
        </>
      ) : (
        <>
          <p className="wrap-anywhere">
            {invite.kind === "wrong_account"
              ? `This invitation was sent to another email address. You are signed in as ${user.email}.`
              : "This invitation has expired or was already used. Ask your teacher for a new one."}
          </p>
          <Link href="/classes" className="inline-block text-accent underline">
            Your classes
          </Link>
        </>
      )}
    </div>
  );
}
