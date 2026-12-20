import type { Metadata } from "next";
import { StepHeading } from "@/components/auth/parts";

export const metadata: Metadata = { title: "Thank you", robots: { index: false } };

export default async function GuardianDonePage({ searchParams }: PageProps<"/guardian/done">) {
  const approved = (await searchParams).result === "approved";
  return (
    <StepHeading title={approved ? "Thank you, the account is active" : "The account was deleted"}>
      {approved
        ? "We let your child know they can sign in now. You can ask us to delete the account at any time."
        : "Nothing about your child is kept. Thank you for letting us know."}
    </StepHeading>
  );
}
