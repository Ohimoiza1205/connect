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
    a: "You can create an account, but there is nothing to do with it yet. Connect is being built in stages: meetings, whiteboards and classes come next.",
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
    a: "At least 12. People aged 12 need a parent or guardian to set up or approve their account.",
  },
  {
    q: "Will I need a password?",
    a: "No. You will be able to sign in with Google or with a 6-digit code sent to your email.",
  },
  {
    q: "What happens to my data?",
    a: (
      <>
        Today, this website collects no personal data and sets no cookies. What the app will collect
        is described in the draft{" "}
        <Link href="/legal/privacy" className="text-accent underline">
          Privacy Policy
        </Link>
        .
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
        title="Help Center"
        lead="Step-by-step guides will appear here as each part of Connect is released. For now, these are the common questions."
      />
      <Section>
        <div className="max-w-3xl divide-y divide-border-subtle border-y border-border-subtle">
          {faqs.map((f) => (
            <details key={f.q} className="group py-1">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-md py-3 font-medium [&::-webkit-details-marker]:hidden">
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
