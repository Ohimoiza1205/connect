import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { JoinForm } from "@/components/site/join-form";
import { PageIntro } from "@/components/site/page";
import { PracticeCall } from "@/components/site/practice-call";

export const metadata: Metadata = {
  title: "Help Center",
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
        a: "Open it, type your name and choose Ask to join. Someone in the call lets you in. Some calls also ask for a passcode, or for an account, if the host chose that.",
      },
      {
        q: "I have no link. How do I join?",
        a: "Ask the person who invited you to send it again, by text message or email. Every call has its own link, and there is no other way in.",
      },
      {
        id: "cant-come",
        q: "I can\u2019t make it. How do I say so?",
        a: "Press I can\u2019t come in the invitation email, then the button on the page that opens. You need no account. Only the host sees it, and nobody asks why.",
      },
      {
        q: "Is it safe to open the link?",
        a: "If you know who sent it, yes. It opens a page and installs nothing. Nobody can see or hear you until you choose Ask to join or Join now. Not sure? Call that person and ask.",
      },
      {
        q: "Do I need to install anything?",
        a: "No. Connect runs in the web browser on a computer, tablet or phone. An older one works if its browser is from the last two years: update Chrome, Safari, Edge or Firefox if you can.",
      },
      {
        q: "Nobody can see or hear me. Why?",
        a: (
          <>
            Usually the browser is blocking the camera or microphone.{" "}
            <Link href="/check" className="site-link">
              Check your camera and sound
            </Link>
            : it finds the problem and says what to press.
          </>
        ),
      },
      {
        id: "cut-off",
        q: "My internet stopped in the middle of a call. What do I do?",
        a: "Leave the page open. If the connection is back within a few minutes, a meeting you joined lets you in again by itself. If not, open the same link again. After a call with one person, just call them back.",
      },
    ],
  },
  {
    name: "Calling someone",
    faqs: [
      {
        id: "call",
        q: "How do I call someone?",
        a: "In Connect, open Messages, choose the person and press Call. Someone new? Press Call or write. You can call people in your classes, and adults can call other adults by their email address.",
      },
      {
        id: "no-answer",
        q: "They didn't answer. What now?",
        a: "Leave a note, such as \u201cCall me after dinner\u201d. It waits for them in Connect with your missed call. A call rings for a minute, where they have Connect open or turned on call alerts. A message first can help.",
      },
      {
        id: "missed-call",
        q: "Someone called while I was away. Where do I see it?",
        a: "On your Home page for three days, and by email unless you turned that off. Messages shows when it was and any note they left. Press Call there to ring back.",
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
        id: "no-code",
        q: "My sign-in code never came. What do I do?",
        a: "Look in your spam or junk folder. Check that your email address has no mistake in it. After 30 seconds you can press Send a new code. If several arrive, use the newest: a code works for 10 minutes.",
      },
      {
        q: "How old do I need to be?",
        a: (
          <>
            At least 12 to have an account. At 12, a parent or guardian approves it first. Parents
            can see the classes, or take permission back, on the{" "}
            <Link href="/parent" className="site-link">
              page for parents
            </Link>
            .
          </>
        ),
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
        id: "text-size",
        q: "Can I make the words bigger?",
        a: "Yes. In Connect, open Settings, then Appearance, and choose Large or Larger. This website follows the text size of your browser. On a computer, hold Ctrl (Cmd on a Mac) and press +.",
      },
      {
        id: "bothered",
        q: "What if someone bothers me?",
        a: (
          <>
            In a call, open People, then the three dots beside their name. Everywhere else, open{" "}
            <Link href="/report" className="site-link">
              Block or report someone
            </Link>
            . A person reads every report, and the other person is not told. In danger, call your
            local emergency number first.
          </>
        ),
      },
      {
        q: "What happens to my data?",
        a: (
          <>
            You can download it at any time. You can delete your account too: you have 30 days to
            change your mind, then it is erased. What Connect collects is described in the draft{" "}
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
            It is built to, and tested automatically. See the{" "}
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
          Practise joining a call
        </h2>
        <PracticeCall />
        <p className="mt-6 text-[1.0625rem] text-text-2">
          Want to be sure they see and hear you?{" "}
          <Link href="/check" className="site-link">
            Check your camera and sound
          </Link>
        </p>
        <p className="mt-2 text-[1.0625rem] text-text-2">
          Is someone else nervous about it?{" "}
          <Link href="/practice" className="site-link">
            Make a practice call for them
          </Link>
        </p>
        <p className="only-without-js text-text-2">
          Practising needs JavaScript, which is off in this browser. The answers below say the same.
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
          Not here?{" "}
          <Link href="/contact" className="site-link">
            Write to us
          </Link>
        </p>
      </div>
    </>
  );
}
