import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { WelcomeFlow } from "@/components/auth/welcome-flow";
import { safeNext } from "@/lib/safe-next";
import { getSession } from "@/server/session";

export const metadata: Metadata = { title: "Welcome" };

export default async function WelcomePage({ searchParams }: PageProps<"/welcome">) {
  const params = await searchParams;
  const next = safeNext(typeof params.next === "string" ? params.next : null);
  const session = await getSession();
  if (!session) redirect("/sign-in");
  if (session.user.onboardedAt) redirect(`/continue?next=${encodeURIComponent(next)}`);
  return <WelcomeFlow defaultName={session.user.name} next={next} />;
}
