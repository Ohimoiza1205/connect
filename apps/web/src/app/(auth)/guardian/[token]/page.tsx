import type { Metadata } from "next";
import Link from "next/link";
import { StepHeading } from "@/components/auth/parts";
import { Button } from "@/components/ui/button";
import { openRequest } from "@/server/guardian";
import { decideGuardianRequest } from "./actions";

export const metadata: Metadata = {
  title: "Parent or guardian approval",
  robots: { index: false },
};

/** A parent or guardian approves or declines a 12-year-old's account (D-012, ACC-12). */
export default async function GuardianPage({ params }: PageProps<"/guardian/[token]">) {
  const { token } = await params;
  const request = await openRequest(token);
  if (!request) {
    return (
      <div className="space-y-4">
        <StepHeading title="This link no longer works">
          If you already answered, there is nothing more to do. If not, the link expired after 7
          days: your child can send a new one from Connect.
        </StepHeading>
      </div>
    );
  }
  return (
    <div className="connect-step space-y-6">
      <StepHeading title={`${request.user.name} would like to use Connect`}>
        Connect is an app for video calls, classes, homework and shared whiteboards. Because{" "}
        {request.user.name} is 12, they need your permission first.
      </StepHeading>
      <div className="space-y-2 text-sm text-text-2">
        <p className="font-medium text-text">If you say yes:</p>
        <ul className="ml-5 list-disc space-y-1">
          <li>
            Their profile is private and they can only be found by people they share a class or
            meeting with.
          </li>
          <li>
            We never show ads, sell data or let staff look at their meetings, messages or classwork.
          </li>
          <li>You can ask us to delete the account at any time.</li>
        </ul>
        <p>
          Read the draft{" "}
          <Link href="/legal/privacy" className="text-accent underline">
            Privacy Policy
          </Link>{" "}
          and{" "}
          <Link href="/legal/terms" className="text-accent underline">
            Terms
          </Link>
          .
        </p>
      </div>
      <form action={decideGuardianRequest} className="flex flex-col gap-3">
        <input type="hidden" name="token" value={token} />
        <Button type="submit" name="decision" value="approve" size="lg">
          Yes, I approve
        </Button>
        <Button type="submit" name="decision" value="decline" variant="secondary" size="lg">
          No, delete the account
        </Button>
      </form>
    </div>
  );
}
