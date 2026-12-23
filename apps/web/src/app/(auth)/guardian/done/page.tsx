import type { Metadata } from "next";
import Link from "next/link";
import { StepHeading } from "@/components/auth/parts";

export const metadata: Metadata = { title: "Thank you", robots: { index: false } };

export default async function GuardianDonePage({ searchParams }: PageProps<"/guardian/done">) {
  const { result } = await searchParams;
  if (result === "approved") {
    return (
      <div className="space-y-4">
        <StepHeading title="Thank you, your answer is saved">
          Your child sees it when they open Connect. We sent you an email with the way to change
          your mind.
        </StepHeading>
        <p className="text-text-2">
          Keep the address of the{" "}
          <Link href="/parent" className="text-accent underline">
            parent page
          </Link>
          : there you can see that the account is on, and take your permission back.
        </p>
      </div>
    );
  }
  if (result === "not_parent") {
    return (
      <StepHeading title="Thank you for telling us">
        The account stays closed. We will not write to you about this child again.
      </StepHeading>
    );
  }
  return (
    <StepHeading title="Your answer is saved">
      A new account is deleted now. One that was in use before is closed now and deleted in 7 days,
      and your child gets an email about it.
    </StepHeading>
  );
}
