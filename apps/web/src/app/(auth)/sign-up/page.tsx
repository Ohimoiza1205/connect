import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SignInFlow } from "@/components/auth/sign-in-flow";
import { serverEnv } from "@/lib/env";
import { safeNext } from "@/lib/safe-next";
import { inviteOnly } from "@/server/admission";
import { brakeOn } from "@/server/brakes";
import { getSession } from "@/server/session";

export const metadata: Metadata = { title: "Create your account" };

export default async function SignUpPage({ searchParams }: PageProps<"/sign-up">) {
  const params = await searchParams;
  const next = safeNext(typeof params.next === "string" ? params.next : null);
  if (await getSession()) redirect(`/continue?next=${encodeURIComponent(next)}`);
  const env = serverEnv();
  const [paused, invited] = await Promise.all([brakeOn("signups"), inviteOnly()]);
  return (
    <>
      {paused ? (
        <p role="status" className="mb-6 rounded-md bg-warning-subtle px-4 py-3 text-sm">
          New accounts are paused for now. If you already have an account, you can sign in below.
        </p>
      ) : null}
      <p className="mb-6 text-sm text-text-2">
        {invited && !paused
          ? "Connect is by invitation for now, and free. "
          : "Connect is still in testing and not open to the public yet. "}
        <Link href="/about" className="font-medium text-accent underline underline-offset-3">
          Where we are
        </Link>
      </p>
      <SignInFlow
        mode="sign-up"
        googleEnabled={Boolean(env.GOOGLE_CLIENT_ID)}
        next={next}
        invited={invited}
        toMeet={params.for === "meeting"}
        problem={typeof params.error === "string" ? params.error : undefined}
      />
    </>
  );
}
