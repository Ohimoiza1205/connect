import type { Metadata } from "next";
import Link from "next/link";
import { ContactAddress } from "@/components/site/contact-address";
import { Badge, PageIntro, Prose, Section } from "@/components/site/page";
import { Sketch } from "@/components/site/sketch";

export const metadata: Metadata = {
  title: "Security",
  description: "The security measures in place today and how to report a weakness.",
};

/** Only measures that exist in the code today. Update as phases add more (docs/SECURITY.md). */
const promises = [
  {
    title: "Our staff console cannot open your content.",
    text: "It has no way into calls, messages, boards or files, and an automatic test fails if anyone adds one. If you report something, staff see what you chose to include.",
  },
  {
    title: "Nobody is watching you read this.",
    text: "No third-party scripts, analytics, trackers or ads. Even the fonts and videos come from Connect itself.",
  },
  {
    title: "There is no password to steal.",
    text: "You sign in with a one-time code. Codes are stored scrambled, last 10 minutes and stop working after 5 wrong tries.",
  },
];

const inPlace = [
  {
    title: "Every request is checked",
    text: "Access rules run on the server, refuse unless something allows them, and are covered by tests.",
  },
  {
    title: "Short-lived keys",
    text: "Joining a call or opening a board uses a key for that one room or board. It expires within 10 minutes.",
  },
  {
    title: "Your devices",
    text: "See where you are signed in and sign out any device. Deleting your account needs a recent sign-in.",
  },
  {
    title: "Locked-down pages",
    text: "Pages refuse scripts we did not send and cannot be hidden inside other sites. Only Connect's own pages can ask for your camera.",
  },
  {
    title: "Care with younger people",
    text: "Anyone under 18 can only be messaged by people in their classes. Anyone can block a person or report a message.",
  },
  {
    title: "Two steps for staff",
    text: "Staff need an email code and an authenticator app, and everything they do goes into a log.",
  },
  {
    title: "Checked on every change",
    text: "Each change to the code is scanned for vulnerable packages and for keys committed by mistake.",
  },
];

const planned = [
  "Optional passkeys for your account, and passkeys or security keys for staff",
  "Encryption of stored data and backups",
  "A virus scan for uploaded files. Until then, open files only from people you trust",
];

export default function SecurityPage() {
  return (
    <>
      <PageIntro
        title="Private, and built to stay that way."
        lead="Everything on this page is in place in our test version today, unless it says planned."
        mark={<Sketch of="security" />}
      />
      <Section className="pt-0">
        <ul>
          {promises.map((p) => (
            <li key={p.title} className="print-row">
              <h2 className="site-h2-stop">{p.title}</h2>
              <p className="max-w-lg text-[1.0625rem] leading-relaxed text-text-2">{p.text}</p>
            </li>
          ))}
        </ul>
      </Section>
      <Section title="How it is protected" className="pt-16">
        <ul className="border-b border-border-subtle">
          {inPlace.map((item) => (
            <li
              key={item.title}
              className="grid gap-x-8 gap-y-1 border-t border-border-subtle py-5 sm:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]"
            >
              <h3 className="text-[1.0625rem] font-semibold">{item.title}</h3>
              <p className="max-w-2xl text-text-2">{item.text}</p>
            </li>
          ))}
        </ul>
      </Section>
      <Section title="Planned before launch" className="pt-16">
        <ul className="max-w-3xl space-y-3">
          {planned.map((item) => (
            <li key={item} className="flex items-start gap-3 text-text-2">
              <Badge>Planned</Badge>
              {item}
            </li>
          ))}
        </ul>
        <p className="mt-6 max-w-3xl text-sm text-muted">
          Connect holds no security certifications. We will not claim any until an independent
          auditor has granted them. Calls are encrypted on their way to and from our server, not end
          to end.
        </p>
      </Section>
      <Section id="report" className="scroll-mt-16 pt-16 pb-28">
        <div className="page-split border-t border-border pt-10">
          <h2 className="site-h2-stop">Report a weakness</h2>
          <Prose>
            <p>
              Please tell us privately first: <ContactAddress kind="security" />. Include what you
              found, how to reproduce it, and what someone could do with it.
            </p>
            <h3>While testing, please</h3>
            <ul>
              <li>only use accounts and data that belong to you,</li>
              <li>not read, change or delete anyone else&apos;s data,</li>
              <li>not slow the service down for others (no denial-of-service or load testing),</li>
              <li>give us reasonable time to fix the problem before you share it.</li>
            </ul>
            <p>
              If you follow these steps in good faith, we will not pursue or support any complaint
              against you. This promise is a draft until reviewed by a lawyer. See also the{" "}
              <Link href="/legal/acceptable-use">Acceptable Use Policy</Link> and{" "}
              <a href="/.well-known/security.txt">security.txt</a>.
            </p>
          </Prose>
        </div>
      </Section>
    </>
  );
}
