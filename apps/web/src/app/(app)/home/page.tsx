import type { Metadata } from "next";
import Link from "next/link";
import { Greeting } from "@/components/app/greeting";
import { Notice } from "@/components/site/page";
import { cancelDeletion } from "@/server/actions/account";
import { DELETION_GRACE_DAYS } from "@/server/account";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Home" };

export default async function HomePage() {
  const { user } = await requireActiveUser();
  const deletionDate = user.deletionRequestedAt
    ? new Date(new Date(user.deletionRequestedAt).getTime() + DELETION_GRACE_DAYS * 86_400_000)
    : null;
  return (
    <div className="space-y-10">
      {deletionDate ? (
        <Notice tone="danger" title="Your account is scheduled for deletion">
          <p>
            It will be deleted on{" "}
            <time dateTime={deletionDate.toISOString()}>{deletionDate.toDateString()}</time>.
          </p>
          <form action={cancelDeletion} className="mt-2">
            <button type="submit" className="font-medium text-accent underline">
              Keep my account
            </button>
          </form>
        </Notice>
      ) : null}
      <Greeting name={user.name} timeZone={user.timeZone ?? undefined} />
      <div className="rounded-lg border border-dashed border-border p-6">
        <p className="font-medium">Your meetings, classes and whiteboards will show here.</p>
        <p className="mt-1 text-text-2">
          They are being built now. Your account is ready, so you will be able to use them as soon
          as they arrive. See{" "}
          <Link href="/features" className="text-accent underline">
            what is planned
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
