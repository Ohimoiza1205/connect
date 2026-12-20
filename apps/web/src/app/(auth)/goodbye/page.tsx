import type { Metadata } from "next";
import Link from "next/link";
import { StepHeading } from "@/components/auth/parts";
import { DELETION_GRACE_DAYS } from "@/server/account";

export const metadata: Metadata = { title: "Account scheduled for deletion" };

export default function GoodbyePage() {
  return (
    <div className="connect-step space-y-6">
      <StepHeading title="Your account will be deleted">
        You have been signed out everywhere. Your account and everything in it will be deleted in{" "}
        {DELETION_GRACE_DAYS} days. To keep it, just sign in again before then.
      </StepHeading>
      <Link href="/" className="text-accent underline">
        Back to the Connect website
      </Link>
    </div>
  );
}
