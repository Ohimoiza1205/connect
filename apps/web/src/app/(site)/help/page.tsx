import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { JoinForm } from "@/components/site/join-form";
import { PageIntro } from "@/components/site/page";
import { Sketch } from "@/components/site/sketch";

export const metadata: Metadata = {
  title: "Help Center",
  description: "How to join a call, what you need, and what happens to your data.",
};

/** Only questions about things that exist today (WEB-06). */
const groups: { name: string; faqs: { q: string; a: ReactNode }[] }[] = [
  {
    name: "Joining a call",
    faqs: [
      {
        q: "Someone sent me a link. What do I do?",
        a: "Open it. Check your camera, type your name and choose Ask to join. The person who invited you lets you in. You usually do not need an account, unless they chose to require one.",
      },
      {
        q: "Do I need to install anything?",
        a: "No. Connect runs in the web browser on a computer, tablet or phone.",
      },
      {
        q: "Nobody can see or hear me. Why?",
        a: "Your browser asks once whether Connect may use the camera and microphone. If you chose Block, open the settings beside the web address, allow both, and load the page again.",
      },
    ],
  },
  {
    name: "Your account",
    faqs: [
      {
        q: "Can I use Connect yet?",
        a: "Not yet. Meetings, whiteboards and classes are built and being tested. Connect opens to the public later.",
      },
      {
        q: "Will I need a password?",
        a: "No. You sign in with a 6-digit code sent to your email.",
      },
      {
        q: "How old do I need to be?",
        a: "At least 12 to have an account. At 12, a parent or guardian approves it first.",
      },
      {
        q: "Will it cost anything?",
        a: (
          <>
            No, and no feature will be locked behind payment. A few{" "}
            <Link href="/features#fair-use" className="site-link">
              limits
            </Link>{" "}
            apply equally to everyone to keep it running.
          </>
        ),
      },
    ],
  },
  {
    name: "Privacy and access",
    faqs: [
      {
        q: "What happens to my data?",
        a: (
          <>
            You can download all of it or delete your account at any time. What Connect collects is
            described in the draft{" "}
            <Link href="/legal/privacy" className="site-link">
              Privacy Policy
            </Link>
            .
          </>
        ),
      },
      {
        q: "Does it work with a keyboard and screen reader?",
        a: (
          <>
            It should. See the{" "}
            <Link href="/accessibility" className="site-link">
              accessibility statement
            </Link>{" "}
            for known gaps, and tell us if anything gets in your way.
          </>
        ),
      },
    ],
  },
];

export default function HelpPage() {
  return (
    <>
      <PageIntro
        title="How can we help?"
        lead="Mostly: open the link, type your name, wait to be let in."
        mark={<Sketch of="help" />}
      />
      <div className="mx-auto grid w-full max-w-7xl gap-x-20 gap-y-14 grid-cols-[minmax(0,1fr)] px-5 pb-28 lg:grid-cols-[minmax(0,1fr)_23rem] lg:px-8">
        <aside
          aria-label="Join a call"
          className="h-fit rounded-2xl border border-border-subtle bg-surface p-6 lg:sticky lg:top-24 lg:order-2"
        >
          <JoinForm />
        </aside>
        <div className="space-y-14">
          {groups.map((g, i) => (
            <section key={g.name} aria-labelledby={`help-${i}`}>
              <h2 id={`help-${i}`} className="site-h2-stop mb-3">
                {g.name}
              </h2>
              {g.faqs.map((f, k) => (
                <details
                  key={f.q}
                  open={i === 0 && k === 0}
                  className="group border-b border-border-subtle"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-md py-5 text-[1.0625rem] font-medium hover:text-accent [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <svg
                      viewBox="0 0 16 16"
                      aria-hidden="true"
                      className="size-4 shrink-0 text-muted transition-transform duration-200 group-open:rotate-180"
                    >
                      <path
                        d="M3 5.5 8 10.5 13 5.5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </summary>
                  <p className="max-w-2xl pb-6 text-[1.0625rem] leading-relaxed text-text-2">
                    {f.a}
                  </p>
                </details>
              ))}
            </section>
          ))}
          <p className="text-[1.0625rem] text-text-2">
            Not here?{" "}
            <Link href="/contact" className="site-link">
              Write to us
            </Link>
          </p>
        </div>
      </div>
    </>
  );
}
