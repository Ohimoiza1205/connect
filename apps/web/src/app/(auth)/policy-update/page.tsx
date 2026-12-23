import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { StepHeading } from "@/components/auth/parts";
import { DeleteAccountForm } from "@/components/app/delete-account-form";
import { Button } from "@/components/ui/button";
import { safeNext } from "@/lib/safe-next";
import { getLegalDoc } from "@/content/legal";
import { acceptUpdatedPolicies } from "@/server/actions/account";
import { policiesToAccept } from "@/server/consent";
import { destinationFor, getSession } from "@/server/session";

export const metadata: Metadata = { title: "We updated our policies" };

/** Shown once after a material policy change, before anything else (PRIV-02, LEG-02). */
export default async function PolicyUpdatePage({ searchParams }: PageProps<"/policy-update">) {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  const elsewhere = destinationFor(session.user);
  if (elsewhere) redirect(elsewhere);
  const asked = (await searchParams).next;
  const next = safeNext(typeof asked === "string" ? asked : null);
  const pending = await policiesToAccept(session.user.id);
  if (pending.length === 0) redirect(next);
  const docs = pending.map((slug) => getLegalDoc(slug)!);
  return (
    <div className="connect-step space-y-6">
      <StepHeading title="We updated our policies">
        Please read what changed. To keep using Connect, you need to agree to the new{" "}
        {docs.length === 1 ? "version" : "versions"}.
      </StepHeading>
      {docs.map((d) => (
        <section key={d.slug} aria-labelledby={`changes-${d.slug}`} className="space-y-2">
          <h2 id={`changes-${d.slug}`} className="font-semibold">
            {d.title}, version {d.version}
          </h2>
          {d.changes?.length ? (
            <ul className="list-disc space-y-1 pl-5 text-sm text-text-2">
              {d.changes.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          ) : null}
          <Link href={`/legal/${d.slug}`} target="_blank" className="text-sm text-accent underline">
            Read the full {d.title.toLowerCase()} (opens in a new tab)
          </Link>
        </section>
      ))}
      <form action={acceptUpdatedPolicies.bind(null, next)}>
        <Button type="submit" className="w-full">
          Agree and continue
        </Button>
      </form>
      <details className="text-sm">
        <summary className="cursor-pointer text-text-2">I do not agree</summary>
        <div className="mt-3 space-y-3">
          <p className="text-text-2">
            You can sign out, or delete your account. Deleting signs you out everywhere and erases
            the account after 30 days.{" "}
            <a href="/api/account/export" className="text-accent underline">
              Download a copy of your data
            </a>{" "}
            first if you want one.
          </p>
          <DeleteAccountForm />
          <SignOutButton />
        </div>
      </details>
    </div>
  );
}
