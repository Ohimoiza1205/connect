import type { Metadata } from "next";
import Link from "next/link";
import { StepHeading } from "@/components/auth/parts";

export const metadata: Metadata = { title: "Connect is for people 12 and older" };

/** Shown after the age gate stops someone under 12. Everything about them is already erased. */
export default function TooYoungPage() {
  return (
    <div className="connect-step space-y-6">
      <StepHeading title="Connect is for people 12 and older">
        We didn&apos;t save anything about you. You&apos;re welcome back when you turn 12. Someone
        else in your family can make an account on this device tomorrow.
      </StepHeading>
      <Link href="/" className="text-accent underline">
        Back to the Connect website
      </Link>
    </div>
  );
}
