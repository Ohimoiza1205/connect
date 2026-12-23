import type { Metadata } from "next";
import { SingleButtonForm } from "@/components/classes/forms";
import { acceptInviteAction } from "@/server/actions/classes";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Class invitation" };

/** An emailed class invitation. Accepting needs a press, so mail scanners never accept it. */
export default async function ClassInvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { user } = await requireActiveUser();
  const { token } = await params;
  return (
    <div className="max-w-xl space-y-4">
      <h1 className="text-[1.75rem] leading-tight font-semibold tracking-tight">
        Class invitation
      </h1>
      <p className="text-text-2">You are signed in as {user.email}.</p>
      <SingleButtonForm action={acceptInviteAction.bind(null, token)} label="Accept and join" />
    </div>
  );
}
