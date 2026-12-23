import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { GuardianForm } from "@/components/auth/guardian-form";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { StepHeading } from "@/components/auth/parts";
import { LookAgain } from "@/components/auth/look-again";
import { serverEnv } from "@/lib/env";
import { maskEmail } from "@/lib/mask-email";
import { longDate } from "@/lib/relative-time";
import { db } from "@/server/db";
import { erasedAfterWithdrawal, unansweredUntil } from "@/server/guardian";
import { graduate } from "@/server/guardian-age";
import { getSession } from "@/server/session";

export const metadata: Metadata = { title: "Waiting for approval" };

export default async function WaitingPage() {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  if (session.user.status !== "pending_guardian") redirect("/continue");
  if (await graduate(session.user.id)) redirect("/continue");
  const [child, last, refusal] = await Promise.all([
    db().user.findUnique({
      where: { id: session.user.id },
      select: { guardianWithdrawnAt: true, createdAt: true },
    }),
    db().guardianRequest.findFirst({
      // Not decided is empty in the database, and "not superseded" alone would leave those out.
      where: {
        userId: session.user.id,
        OR: [{ decision: null }, { decision: { not: "superseded" } }],
      },
      orderBy: { createdAt: "desc" },
    }),
    db().guardianRequest.findFirst({
      where: { userId: session.user.id, decision: { in: ["not_parent", "replaced"] } },
      orderBy: { decidedAt: "desc" },
      select: { decidedAt: true },
    }),
  ]);
  const contact = serverEnv().CONTACT_EMAIL;

  if (child?.guardianWithdrawnAt) {
    return (
      <div className="connect-step space-y-6">
        <LookAgain />
        <StepHeading title="Your account is closed for now">
          Your parent or guardian took back their permission. Unless they change their mind, your
          account is deleted on {longDate(erasedAfterWithdrawal(child.guardianWithdrawnAt), "UTC")}.
        </StepHeading>
        <p className="text-text-2">
          Talk to them if you can. If you think it was not them, or something about this worries
          you, talk to an adult you trust, such as a teacher, or write to us at{" "}
          <a href={`mailto:${contact}`} className="text-accent underline">
            {contact}
          </a>
          . If you are in danger, call the police.
        </p>
        <Export />
        <SignOutButton />
      </div>
    );
  }

  const open = last && !last.decidedAt && last.expiresAt > new Date();
  return (
    <div className="connect-step space-y-6">
      <LookAgain />
      {open ? (
        <StepHeading title="Waiting for your parent or guardian">
          We emailed {maskEmail(last.guardianEmail)}. When they say yes, this page opens Connect by
          itself. Nothing there? Ask them to look in the spam folder too.
        </StepHeading>
      ) : last?.decision === "not_parent" ? (
        <StepHeading title="That was not the right address">
          The person at {maskEmail(last.guardianEmail)} told us that they are not your parent or
          guardian. Check the address with your parent and try again.
        </StepHeading>
      ) : last?.decision === "replaced" ? (
        <StepHeading title="We need to ask another parent">
          The permission you had does not count any more. Give us the email address of another
          parent or guardian. Nothing in your account was deleted.
        </StepHeading>
      ) : last && !last.decidedAt ? (
        <StepHeading title="Your parent did not answer in time">
          The link we sent to {maskEmail(last.guardianEmail)} worked for 7 days. Send a new one, and
          tell them that it is coming.
        </StepHeading>
      ) : (
        <StepHeading title="Let's ask a parent">
          Because you&apos;re under 13, a parent or guardian needs to say yes first. We&apos;ll
          email them a link.
        </StepHeading>
      )}
      <GuardianForm submitLabel={open ? "Send to another email" : "Send request"} />
      {child ? (
        <p className="text-sm text-text-2">
          If nobody says yes, your account is deleted after{" "}
          {longDate(unansweredUntil(child, refusal?.decidedAt ?? null), "UTC")}.
        </p>
      ) : null}
      <Export />
      <SignOutButton />
    </div>
  );
}

function Export() {
  return (
    <p className="text-sm text-text-2">
      <a href="/api/account/export" className="underline">
        Download what Connect has about you
      </a>
    </p>
  );
}
