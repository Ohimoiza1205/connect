import { SteadyForm } from "@/components/ui/steady-form";
import { Notice } from "@/components/site/page";
import { serverEnv } from "@/lib/env";
import { DELETION_GRACE_DAYS } from "@/server/account";
import { cancelDeletion } from "@/server/actions/account";
import { db } from "@/server/db";

/**
 * On every page until it is cancelled: someone who comes back through a link to a message or a
 * class must not lose the account because they never opened Home.
 */
export async function DeletionNotice({
  user,
}: {
  user: { id: string; deletionRequestedAt?: Date | string | null };
}) {
  if (!user.deletionRequestedAt) return null;
  const me = await db().user.findUnique({
    where: { id: user.id },
    select: { deletionByStaff: true },
  });
  const date = new Date(
    new Date(user.deletionRequestedAt).getTime() + DELETION_GRACE_DAYS * 86_400_000,
  );
  return (
    <div className="mb-8">
      <Notice tone="danger" title="Your account is scheduled for deletion">
        <p>
          It will be deleted on <time dateTime={date.toISOString()}>{date.toDateString()}</time>.
        </p>
        {me?.deletionByStaff ? (
          <p className="mt-2">
            The Connect team started this deletion. If you think it is a mistake, write to{" "}
            <a href={`mailto:${serverEnv().CONTACT_EMAIL}`} className="text-accent underline">
              {serverEnv().CONTACT_EMAIL}
            </a>
            .
          </p>
        ) : (
          <SteadyForm action={cancelDeletion} className="mt-2">
            <button type="submit" className="font-medium text-accent underline">
              Keep my account
            </button>
          </SteadyForm>
        )}
      </Notice>
    </div>
  );
}
