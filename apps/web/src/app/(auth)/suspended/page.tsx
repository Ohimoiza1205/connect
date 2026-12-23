import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { StepHeading } from "@/components/auth/parts";
import { serverEnv } from "@/lib/env";
import { longDate } from "@/lib/relative-time";
import { DELETION_GRACE_DAYS } from "@/server/account";
import { db } from "@/server/db";
import { erasedAfterWithdrawal } from "@/server/guardian";
import { getSession } from "@/server/session";

export const metadata: Metadata = { title: "Account paused" };

export default async function SuspendedPage() {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  if (session.user.status !== "suspended") redirect("/continue");
  const account = await db().user.findUnique({
    where: { id: session.user.id },
    select: { guardianWithdrawnAt: true },
  });
  const contact = serverEnv().CONTACT_EMAIL;
  const asked = session.user.deletionRequestedAt;
  const deletion = asked
    ? new Date(new Date(asked).getTime() + DELETION_GRACE_DAYS * 86_400_000)
    : null;
  return (
    <div className="connect-step space-y-6">
      <StepHeading title="Your account is paused">
        The Connect team has paused this account, so it can&apos;t be used right now. If you think
        this is a mistake, email {contact} from this address and we will look into it.
      </StepHeading>
      <p className="text-sm text-text-2">
        {deletion ? (
          <>
            This account will be deleted on{" "}
            <time dateTime={deletion.toISOString()}>{deletion.toDateString()}</time>. To keep it,
            write to us before then.{" "}
          </>
        ) : (
          <>
            {account?.guardianWithdrawnAt
              ? `Your parent or guardian also took back their permission, so it is deleted on ${longDate(erasedAfterWithdrawal(account.guardianWithdrawnAt), "UTC")}. `
              : "Nothing was deleted. "}
          </>
        )}
        <a href="/api/account/export" className="text-accent underline">
          Download your data
        </a>
        . If it has been a while since you signed in, sign out and in again first.
      </p>
      <SignOutButton />
    </div>
  );
}
