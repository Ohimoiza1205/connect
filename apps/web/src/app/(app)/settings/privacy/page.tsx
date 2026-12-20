import type { Metadata } from "next";
import Link from "next/link";
import { DeleteAccountForm } from "@/components/app/delete-account-form";
import { getLegalDoc } from "@/content/legal";
import { DELETION_GRACE_DAYS } from "@/server/account";
import { db } from "@/server/db";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Privacy and data" };

export default async function PrivacySettingsPage() {
  const { user } = await requireActiveUser();
  const consents = await db().policyAcceptance.findMany({
    where: { userId: user.id },
    orderBy: { acceptedAt: "desc" },
  });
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
        <p className="text-sm text-muted">
          Downloading a copy of your data will be added in a later stage.
        </p>
      </section>
      <section aria-labelledby="delete-h" className="space-y-3">
        <h2 id="delete-h" className="text-xl font-semibold">
          Delete your account
        </h2>
        <p className="text-text-2">
          Your account will be signed out everywhere and deleted after {DELETION_GRACE_DAYS} days.
          If you change your mind, sign in again before then and choose to keep it.
        </p>
        <DeleteAccountForm />
      </section>
    </div>
  );
}
