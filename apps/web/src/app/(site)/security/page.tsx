import type { Metadata } from "next";
import Link from "next/link";
import { ContactAddress } from "@/components/site/contact-address";
import { Badge, PageIntro, Prose, Section } from "@/components/site/page";

export const metadata: Metadata = {
  title: "Security",
  description: "The security measures in place today and how to report a weakness.",
};

/** Only measures that exist in the code today. Update as phases add more (docs/SECURITY.md). */
const inPlace = [
  {
    title: "Locked-down pages",
    text: "Strict security headers and a one-time script key on every page block injected scripts and framing. Camera and microphone work only on Connect's own pages.",
  },
  {
    title: "No trackers",
    text: "No third-party scripts, analytics or ads. Even the fonts come from Connect itself.",
  },
  {
    title: "Safe sign-in codes",
    text: "One-time codes are stored hashed, expire in 10 minutes and stop working after 5 wrong tries.",
  },
  {
    title: "Your devices",
    text: "See where you are signed in and sign out any device. Deleting your account needs a recent sign-in.",
  },
  {
    title: "Deny by default",
    text: "Every access rule runs on the server, denies unless allowed, and is covered by tests.",
  },
  {
    title: "Staff cannot see your content",
    text: "The staff console has no way to open calls, messages, boards or files. A test fails if it ever tries.",
  },
  {
    title: "Two-step staff sign-in",
    text: "Staff need an email code and an authenticator app. Every staff action goes into a log that cannot be edited.",
  },
  {
    title: "Checked on every change",
    text: "Each code change is scanned for vulnerable packages and for passwords or keys committed by mistake.",
  },
  {
    title: "Security log",
    text: "Sign-ins and account changes are logged, with network addresses shortened so they do not point to one home.",
  },
];

const planned = [
  "Optional passkeys for your account, and passkeys or security keys for staff",
  "Encryption of stored data and backups",
  "Short-lived, single-room access tokens for meetings and whiteboards",
];

export default function SecurityPage() {
  return (
    <>
      <PageIntro
        eyebrow="Security"
        title="Built to keep your account and your content safe."
        lead="Everything below is in place today. Connect is not live yet, so no one's personal data is stored."
      />
      <Section>
        <ul className="grid overflow-hidden rounded-xl border border-border-subtle sm:grid-cols-2 lg:grid-cols-3">
          {inPlace.map((item) => (
            <li
              key={item.title}
              className="-mt-px -ml-px border-t border-l border-border-subtle p-7"
            >
              <h2 className="font-semibold">{item.title}</h2>
              <p className="mt-2 text-text-2">{item.text}</p>
            </li>
          ))}
        </ul>
      </Section>
      <Section title="Coming before launch">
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
          auditor has granted them.
        </p>
      </Section>
      <Section id="report" title="Report a weakness" className="scroll-mt-16 pb-24">
        <div className="rounded-xl border border-border-subtle bg-surface p-7">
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
