import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignInFlow } from "@/components/auth/sign-in-flow";
import { serverEnv } from "@/lib/env";
import { safeNext } from "@/lib/safe-next";
import { getSession } from "@/server/session";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  const params = await searchParams;
  const next = safeNext(typeof params.next === "string" ? params.next : null);
  if (await getSession()) redirect(`/continue?next=${encodeURIComponent(next)}`);
  const env = serverEnv();
  return (
    <SignInFlow
      mode="sign-in"
      googleEnabled={Boolean(env.GOOGLE_CLIENT_ID)}
      next={next}
      problem={typeof params.error === "string" ? params.error : undefined}
    />
  );
}
