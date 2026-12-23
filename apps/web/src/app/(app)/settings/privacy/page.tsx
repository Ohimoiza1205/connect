import type { Metadata } from "next";
import Link from "next/link";
import { DeleteAccountForm } from "@/components/app/delete-account-form";
import { getLegalDoc } from "@/content/legal";
import { DELETION_GRACE_DAYS } from "@/server/account";
import { unblockAction } from "@/server/actions/messages";
import { signInAgain } from "@/server/actions/sign-out";
import { db } from "@/server/db";
import { blockedPeople } from "@/server/messages/service";
import { isFresh, requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Privacy and data" };

export default async function PrivacySettingsPage() {
  const session = await requireActiveUser();
  const { user } = session;
  const [consents, blocked] = await Promise.all([
    db().policyAcceptance.findMany({
      where: { userId: user.id },
      orderBy: { acceptedAt: "desc" },
    }),
    blockedPeople(user.id),
  ]);
  return (
    <div className="space-y-10">
      <section aria-labelledby="consent-h" className="space-y-3">
        <h2 id="consent-h" className="text-xl font-semibold">
          Policies you accepted
        </h2>
        <ul className="divide-y divide-border-subtle border-y border-border-subtle">
          {consents.map((c) => (
            <li key={c.id} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
              <Link href={`/legal/${c.policy}`} className="text-accent underline">
                {getLegalDoc(c.policy)?.title ?? c.policy}
              </Link>
              <span className="text-muted">
                Version {c.version}, accepted{" "}
                <time dateTime={c.acceptedAt.toISOString()}>{c.acceptedAt.toDateString()}</time>
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="download-h" className="space-y-3">
        <h2 id="download-h" className="text-xl font-semibold">
          Download your data
        </h2>
        <p className="text-text-2">
          A ZIP file with your account details, meetings, classes, work, messages and notifications
          (as JSON), your whiteboards (as Excalidraw files) and the files you uploaded. Recordings
          are not included: Connect never stores them.
        </p>
        {isFresh(session) ? (
          <a
            href="/api/account/export"
            download
            className="inline-flex h-10 items-center rounded-md border border-border-strong px-4 font-medium hover:bg-raised"
          >
            Download my data
          </a>
        ) : (
          <form action={signInAgain.bind(null, "/settings/privacy")} className="space-y-2">
            <p className="text-sm text-text-2">
              For your safety, downloading needs a recent sign-in. Sign in again and you will have
              15 minutes to download.
            </p>
            <button
              type="submit"
              className="inline-flex h-10 items-center rounded-md border border-border-strong px-4 font-medium hover:bg-raised"
            >
              Sign in again to download
            </button>
          </form>
        )}
      </section>
      <section aria-labelledby="blocked-h" className="space-y-3">
        <h2 id="blocked-h" className="text-xl font-semibold">
          Blocked people
        </h2>
        {blocked.length === 0 ? (
          <p className="text-text-2">
            You have not blocked anyone. You can block someone from a conversation in Messages.
          </p>
        ) : (
          <ul className="divide-y divide-border-subtle border-y border-border-subtle">
            {blocked.map((b) => (
              <li key={b.blockedId} className="flex items-center justify-between gap-2 py-3">
                <span>{b.blocked.name}</span>
                <form action={unblockAction.bind(null, b.blockedId)}>
                  <button type="submit" className="text-sm text-accent hover:underline">
                    Unblock<span className="sr-only"> {b.blocked.name}</span>
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="delete-h" className="space-y-3">
        <h2 id="delete-h" className="text-xl font-semibold">
          Delete your account
        </h2>
        {user.deletionRequestedAt ? (
          <p className="text-text-2">You already asked for this. See the top of this page.</p>
        ) : (
          <>
            <p className="text-text-2">
              Your account will be signed out everywhere and deleted after {DELETION_GRACE_DAYS}{" "}
              days. If you change your mind, sign in again before then and choose to keep it.
            </p>
            <DeleteAccountForm />
          </>
        )}
      </section>
    </div>
  );
}
