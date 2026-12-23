import type { ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro, Section } from "@/components/site/page";

export const metadata: Metadata = {
  title: "Help Center",
  description: "Answers to common questions about Connect.",
};

/** Only questions about things that exist today (WEB-06). Feature guides arrive with features. */
const faqs: { q: string; a: ReactNode }[] = [
  {
    q: "Can I use Connect yet?",
    a: "Not yet. Meetings, whiteboards and classes are built and being tested. Connect opens to the public later.",
  },
  {
    q: "Do I need to install anything?",
    a: "No. Connect runs in your web browser on a computer, tablet or phone.",
  },
  {
    q: "How do I join a meeting?",
    a: "Open the link you were sent, or type the meeting code on the home page. If you are not signed in, you wait in the lobby until the host lets you in.",
  },
  {
    q: "Will it cost anything?",
    a: (
      <>
        No. Connect is free and no feature will be locked behind payment. A few{" "}
        <Link href="/features#fair-use" className="text-accent underline">
          fair-use limits
        </Link>{" "}
        apply equally to everyone to keep it running.
      </>
    ),
  },
  {
    q: "How old do I need to be?",
    a: "At least 12. People aged 12 need a parent or guardian to approve their account. Parents can see the classes, or take permission back, at /parent.",
  },
  {
    q: "Will I need a password?",
    a: "No. You sign in with a 6-digit code sent to your email.",
  },
  {
    q: "What happens to my data?",
    a: (
      <>
        You can download all of it or delete your account at any time. What the app collects is
        described in the draft{" "}
        <Link href="/legal/privacy" className="text-accent underline">
          Privacy Policy
        </Link>
        .
      </>
    ),
  },
  {
    q: "What if someone bothers me?",
    a: (
      <>
        In a call, open People, then the three dots beside their name. Everywhere else, open{" "}
        <Link href="/report" className="text-accent underline">
          Block or report someone
        </Link>
        . A person reads every report, and the other person is not told. In danger, call your local
        emergency number first.
      </>
    ),
  },
  {
    q: "Does the website work with a keyboard and screen reader?",
    a: (
      <>
        It should. See the{" "}
        <Link href="/accessibility" className="text-accent underline">
          accessibility statement
        </Link>{" "}
        and tell us if anything gets in your way.
      </>
    ),
  },
];

export default function HelpPage() {
  return (
    <>
      <PageIntro
        eyebrow="Help"
        title="How can we help?"
        lead="Answers to the questions people ask most."
      />
      <Section className="pb-24">
        <div className="max-w-3xl divide-y divide-border-subtle border-y border-border-subtle">
          {faqs.map((f) => (
            <details key={f.q} className="group py-1">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-md py-4 text-lg font-medium [&::-webkit-details-marker]:hidden">
                {f.q}
                <span
                  aria-hidden="true"
                  className="text-muted transition-transform group-open:rotate-45"
                >
                  +
                </span>
              </summary>
              <div className="pb-4 text-text-2">{f.a}</div>
            </details>
          ))}
        </div>
        <p className="mt-6 text-text-2">
          Still stuck?{" "}
          <Link href="/contact" className="text-accent underline">
            Contact us
          </Link>
          .
        </p>
      </Section>
    </>
  );
}
