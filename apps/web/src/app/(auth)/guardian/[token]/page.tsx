import type { Metadata } from "next";
import Link from "next/link";
import { StepHeading } from "@/components/auth/parts";
import { SendingButton } from "@/components/auth/sending-button";
import { buttonVariants } from "@/components/ui/button";
import { serverEnv } from "@/lib/env";
import { addressOfMinor, openRequest } from "@/server/guardian";
import { decideGuardianRequest } from "./actions";

export const metadata: Metadata = {
  title: "Parent or guardian approval",
  robots: { index: false },
  referrer: "no-referrer",
};

/** A parent or guardian decides about a 12-year-old's account (D-012, D-066, ACC-12). */
export default async function GuardianPage({
  params,
  searchParams,
}: PageProps<"/guardian/[token]">) {
  const { token } = await params;
  const request = await openRequest(token);
  const contact = serverEnv().CONTACT_EMAIL;
  if (!request) {
    return (
      <div className="space-y-4">
        <StepHeading title="This link no longer works">
          It was used, a newer one was sent, or it is more than 7 days old. Your child can send a
          new one from Connect.
        </StepHeading>
        <p className="text-text-2">
          Did you say yes before and want to change that? Go to the{" "}
          <Link href="/parent" className="text-accent underline">
            parent page
          </Link>
          .
        </p>
      </div>
    );
  }
  const { name, email } = request.user;
  if (await addressOfMinor(request.guardianEmail)) {
    return (
      <StepHeading title="This needs an adult">
        This email address belongs to a Connect account of someone under 18, so it cannot give
        permission for {name}. {name} can send the question to a parent or guardian instead.
      </StepHeading>
    );
  }

  if ((await searchParams).answer === "no") {
    return (
      <div className="connect-step space-y-6">
        <StepHeading title={`Do you know ${name}?`}>
          The account belongs to {email}. We only have your address because it was typed in as the
          parent&apos;s.
        </StepHeading>
        <form action={decideGuardianRequest} className="space-y-6">
          <input type="hidden" name="token" value={token} />
          <div className="space-y-2">
            <SendingButton name="decision" value="decline" variant="danger" doing="Deleting">
              Yes, delete my child&apos;s account
            </SendingButton>
            <p className="text-sm text-text-2">
              A new account is deleted at once, and this cannot be undone. One that was in use
              before is closed at once and deleted in 7 days.
            </p>
          </div>
          <div className="space-y-2">
            <SendingButton name="decision" value="not_parent" variant="secondary" doing="Sending">
              No, this is not my child
            </SendingButton>
            <p className="text-sm text-text-2">
              The account stays closed and the child is asked for the right address. We will not
              write to you about them again.
            </p>
          </div>
        </form>
        <Link href={`/guardian/${encodeURIComponent(token)}`} className="text-accent underline">
          Back
        </Link>
      </div>
    );
  }

  return (
    <div className="connect-step space-y-6">
      <StepHeading title={`May ${name} use Connect?`}>
        Connect is an app for video calls, classes, homework and shared whiteboards. {name} ({email}
        ) is 12 and gave us your address as their parent or guardian.
      </StepHeading>
      <Facts
        title="What we would keep"
        items={[
          "What they write, upload and draw: messages, class posts, schoolwork, notes, files and whiteboards.",
          "Their grades and feedback, and which meetings and calls they were in. Not the sound or picture.",
          "Today we have their name, email address, month of birth, time zone and how they signed in (device and network address), and your address.",
        ]}
      />
      <Facts
        title="Who would see it"
        items={[
          "Teachers of their classes: name, email address and schoolwork. Classmates: name and posts.",
          "Everyone in a meeting, also people without an account, can see and hear them. A host can record a meeting, and everyone in it is told.",
          "Our staff do not see messages, meetings or schoolwork. The exception is a report: they read what the person who reports something includes.",
          "There are no ads, and we do not sell data.",
        ]}
      />
      <Facts
        title="What you can do later"
        items={[
          "See on the parent page that the account is on, and which classes and teachers it has. Your child can see that you can see this.",
          "Take your permission back there at any time. The account is then deleted.",
        ]}
      />
      <p className="text-sm text-text-2">
        By saying yes you agree to the{" "}
        <Link href="/legal/terms" target="_blank" className="text-accent underline">
          Terms
        </Link>{" "}
        for {name} and to how the{" "}
        <Link href="/legal/privacy" target="_blank" className="text-accent underline">
          Privacy Policy
        </Link>{" "}
        says we use their data. Both are drafts until a lawyer has checked them. If you do not
        answer, the account stays closed and is then deleted. Questions:{" "}
        <a href={`mailto:${contact}`} className="text-accent underline">
          {contact}
        </a>
      </p>
      <form action={decideGuardianRequest} className="flex flex-col gap-3">
        <input type="hidden" name="token" value={token} />
        <SendingButton name="decision" value="approve" doing="Saving">
          Yes, I am their parent or guardian
        </SendingButton>
        <Link
          href={`/guardian/${encodeURIComponent(token)}?answer=no`}
          className={buttonVariants({ variant: "secondary", size: "lg" })}
        >
          No
        </Link>
      </form>
    </div>
  );
}

function Facts({ title, items }: { title: string; items: string[] }) {
  return (
    <section className="space-y-2">
      <h2 className="font-semibold">{title}</h2>
      <ul className="ml-5 list-disc space-y-1 text-text-2">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}
