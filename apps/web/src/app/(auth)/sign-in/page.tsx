import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignInFlow } from "@/components/auth/sign-in-flow";
import { googleHere } from "@/server/google-here";
import { safeNext } from "@/lib/safe-next";
import { inviteOnly } from "@/server/admission";
import { getSession } from "@/server/session";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  const params = await searchParams;
  const next = safeNext(typeof params.next === "string" ? params.next : null);
  if (await getSession()) redirect(`/continue?next=${encodeURIComponent(next)}`);
  // Someone sent here by an invitation may not have an account yet.
  const invited = next !== "/home" && (await inviteOnly());
  return (
    <>
      {invited ? (
        <p className="mb-6 text-sm text-text-2">
          New here? Use the email address you were invited at.
        </p>
      ) : null}
      <SignInFlow
        mode="sign-in"
        googleEnabled={await googleHere()}
        next={next}
        problem={typeof params.error === "string" ? params.error : undefined}
      />
    </>
  );
}
