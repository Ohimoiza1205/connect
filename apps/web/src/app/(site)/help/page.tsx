import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { JoinForm } from "@/components/site/join-form";
import { PageIntro } from "@/components/site/page";
import { PracticeCall } from "@/components/site/practice-call";

export const metadata: Metadata = {
  title: "Help",
  description: "How to join a call, what you need, and what happens to your data.",
};

/**
 * Only questions about things that exist today (WEB-06). An answer with an id can be linked to: the
 * browser opens the question by itself.
 */
const groups: { name: string; faqs: { q: string; a: ReactNode; id?: string }[] }[] = [
  {
    name: "Joining a call",
    faqs: [
      {
        q: "Someone sent me a link. What do I do?",
        a: "Open it, type your name and choose Ask to join. There is nothing to install. Lost it? Ask for it again.",
      },
      {
        id: "cant-come",
        q: "I can\u2019t make it. How do I say so?",
        a: "Press I can\u2019t come in the invitation email. Only the host sees it.",
      },
      {
        q: "Is it safe to open the link?",
        a: "If you know who sent it, yes. Nobody can see or hear you until you ask to join. Not sure? Call that person.",
      },
      {
        q: "Nobody can see or hear me. Why?",
        a: (
          <>
            Your browser may be blocking the camera or microphone.{" "}
            <Link href="/check" className="site-link">
              Check your camera and sound
            </Link>
          </>
        ),
      },
      {
        id: "cut-off",
        q: "My internet stopped during a call. What now?",
        a: "Leave the page open and it brings you back by itself. If not, open the link again.",
      },
    ],
  },
  {
    name: "During a call",
    faqs: [
      {
        id: "slow",
        q: "The picture stops and starts. What helps?",
        a: "Press More, then Sound only. You still hear everyone.",
      },
      {
        id: "background",
        q: "Can I hide the room behind me?",
        a: "Yes, in most browsers. Before you join, open Change devices or background. During a call, press More, then Background and sound.",
      },
      {
        id: "tablet",
        q: "Can I write on a tablet during my lesson?",
        a: "Yes. Press More, then Write on a tablet, and scan the code with it.",
      },
      {
        id: "replay",
        q: "Can my class go through a lesson again?",
        a: "Yes. Press More, then Lesson replay, before you begin. Afterwards it is in your class, under Lessons.",
      },
    ],
  },
  {
    name: "Calling someone",
    faqs: [
      {
        id: "call",
        q: "How do I call someone?",
        a: "Open Messages, choose the person and press Call. For someone new, press Call or write.",
      },
      {
        id: "no-answer",
        q: "They didn't answer. What now?",
        a: "Leave a note. They see it with your missed call. A call rings only where they have Connect open or call alerts on.",
      },
      {
        id: "missed-call",
        q: "Someone called while I was away. Where do I see it?",
        a: "On Home for three days, and in Messages.",
      },
    ],
  },
  {
    name: "Your account",
    faqs: [
      {
        q: "Can I use Connect yet?",
        a: "Not yet. It is being tested and opens to the public later.",
      },
      {
        id: "no-code",
        q: "My sign-in code never came. What do I do?",
        a: "Look in your spam folder and check your email address. Then press Send a new code, and use the newest one.",
      },
      {
        q: "How old do I need to be?",
        a: (
          <>
            At least 12. At 12, a parent or guardian approves it first, and can take that back on
            the{" "}
            <Link href="/parent" className="site-link">
              page for parents
            </Link>
            .
          </>
        ),
      },
    ],
  },
  {
    name: "Privacy and access",
    faqs: [
      {
        id: "text-size",
        q: "Can I make the words bigger?",
        a: "Yes. In Connect, open Settings, then Text size and colors. Here, use your browser\u2019s zoom.",
      },
      {
        id: "bothered",
        q: "What if someone bothers me?",
        a: (
          <>
            In a call, open People, then the three dots beside their name. Elsewhere, open{" "}
            <Link href="/report" className="site-link">
              Block or report someone
            </Link>
            . They are not told. In danger, call your local emergency number first.
          </>
        ),
      },
      {
        q: "What happens to my data?",
        a: (
          <>
            You can download or delete it at any time, in Settings. See the draft{" "}
            <Link href="/legal/privacy" className="site-link">
              Privacy Policy
            </Link>
            .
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
        title="Help"

        mark={
          <div className="w-[23rem]">
            <JoinForm />
          </div>
        }
      >
        <div className="mt-7 max-w-md lg:hidden">
          <JoinForm />
        </div>
      </PageIntro>
      <section
        id="practice"
        aria-labelledby="practice-title"
        className="practice-section scroll-mt-20 mx-auto w-full max-w-7xl px-5 pb-20 lg:px-8"
      >
        <h2 id="practice-title" className="site-h2-stop mb-6">
          Practice joining
        </h2>
        <PracticeCall />
        <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-[1.0625rem]">
          <Link href="/check" className="site-link">
            Camera and sound check
          </Link>
          <Link href="/practice" className="site-link">
            Send a practice call
          </Link>
        </p>
        <p className="only-without-js text-text-2">
          The practice call needs JavaScript, which is off in this browser.
        </p>
      </section>
      <div className="mx-auto w-full max-w-7xl px-5 pb-28 lg:px-8">
        <div className="grid gap-x-16 gap-y-14 grid-cols-[minmax(0,1fr)] lg:grid-cols-2">
          {groups.map((g, i) => (
            <section key={g.name} aria-labelledby={`help-${i}`}>
              <h2 id={`help-${i}`} className="site-h2-stop mb-3">
                {g.name}
              </h2>
              {g.faqs.map((f) => (
                <details key={f.q} className="group border-b border-border-subtle">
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
                  <p
                    id={f.id}
                    className="max-w-2xl scroll-mt-40 pb-6 text-[1.0625rem] leading-relaxed text-text-2"
                  >
                    {f.a}
                  </p>
                </details>
              ))}
            </section>
          ))}
        </div>
        <p className="mt-14 text-[1.0625rem] text-text-2">
          Something else?{" "}
          <Link href="/contact" className="site-link">
            Contact us
          </Link>
        </p>
      </div>
    </>
  );
}
