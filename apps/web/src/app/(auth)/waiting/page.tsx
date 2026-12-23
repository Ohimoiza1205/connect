import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { GuardianForm } from "@/components/auth/guardian-form";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { StepHeading } from "@/components/auth/parts";
import { db } from "@/server/db";
import { getSession } from "@/server/session";

export const metadata: Metadata = { title: "Waiting for approval" };

function maskEmail(email: string) {
  const [local = "", domain = ""] = email.split("@");
  return `${local.slice(0, 1)}${"*".repeat(Math.max(1, local.length - 1))}@${domain}`;
}

export default async function WaitingPage() {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  if (session.user.status !== "pending_guardian") redirect("/continue");
  const last = await db().guardianRequest.findFirst({
    where: { userId: session.user.id, decidedAt: null },
    orderBy: { createdAt: "desc" },
  });
  return (
    <div className="connect-step space-y-6">
      {last ? (
        <StepHeading title="Waiting for your parent or guardian">
          We emailed {maskEmail(last.guardianEmail)}. When they say yes, you can start using
          Connect.
        </StepHeading>
      ) : (
        <StepHeading title="Let's ask a parent">
          Because you&apos;re under 13, a parent or guardian needs to say yes first. We&apos;ll
          email them a link.
        </StepHeading>
      )}
      <GuardianForm submitLabel={last ? "Send to another email" : "Send request"} />
      <p className="text-sm text-text-2">
        <a href="/api/account/export" className="underline">
          Download what Connect has about you
        </a>
      </p>
      <SignOutButton />
    </div>
  );
}
