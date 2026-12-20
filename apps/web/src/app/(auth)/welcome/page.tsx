import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { WelcomeFlow } from "@/components/auth/welcome-flow";
import { getSession } from "@/server/session";

export const metadata: Metadata = { title: "Welcome" };

export default async function WelcomePage() {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  if (session.user.onboardedAt) redirect("/continue");
  return <WelcomeFlow defaultName={session.user.name} />;
}
