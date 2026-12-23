import type { Metadata } from "next";
import Link from "next/link";
import { StepHeading } from "@/components/auth/parts";
import { SendingButton } from "@/components/auth/sending-button";
import { parentLinkWorks } from "@/server/parent-access";
import { openParentPageAction } from "../actions";

export const metadata: Metadata = {
  title: "Parent page",
  robots: { index: false },
  referrer: "no-referrer",
};

/** The link from the email. Mail scanners open links, so only pressing the button uses it up. */
export default async function ParentLinkPage({ params }: PageProps<"/parent/[token]">) {
  const { token } = await params;
  if (!(await parentLinkWorks(token))) {
    return (
      <div className="space-y-4">
        <StepHeading title="This link no longer works">
          A link works once, for 30 minutes.
        </StepHeading>
        <Link href="/parent" className="text-accent underline">
          Get a new link
        </Link>
      </div>
    );
  }
  return (
    <div className="connect-step space-y-6">
      <StepHeading title="Open the parent page">
        It stays open in this browser for 30 minutes.
      </StepHeading>
      <form action={openParentPageAction}>
        <input type="hidden" name="token" value={token} />
        <SendingButton doing="Opening">Open</SendingButton>
      </form>
    </div>
  );
}
