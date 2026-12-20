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
  "Strict browser security headers on every page: a content security policy, no framing by other sites, no content-type guessing, and a referrer policy that keeps addresses private.",
  "Camera, microphone and screen sharing are limited to Connect's own pages.",
  "No third-party scripts, trackers, analytics or ads. Fonts are served by Connect itself, not by Google.",
  "Every code change is checked automatically for known vulnerable packages and for accidentally committed passwords or keys.",
  "Access rules are written once, on the server, and deny by default. They are covered by automated tests.",
  "Sign-in codes are random, stored only in scrambled (hashed) form, expire after 10 minutes and stop working after 5 wrong tries. Code requests are limited per email address and per network address.",
  "Each page allows only the scripts Connect sent with it (a fresh, one-time key per request), which blocks injected scripts.",
  "You can see where you are signed in and sign out any device. Deleting your account needs a recent sign-in.",
  "Sign-ins, sign-outs and account changes are recorded in a security log. Network addresses in the log are shortened so they do not point to one home.",
  "Staff use separate accounts that always need two steps to sign in: a code sent by email and a code from an authenticator app. Each role sees only what its job needs, staff sessions end after 30 idle minutes, and every staff action is recorded in a log that cannot be edited.",
  "The staff console has no way to open anyone's calls, messages, whiteboards or files. An automated test fails if it ever tries.",
];

const planned = [
  "Optional passkeys for your account, and passkeys or security keys for staff.",
  "Encryption of stored data and backups, and encrypted connections everywhere.",
  "Short-lived, single-room access tokens for meetings and whiteboards.",
];

export default function SecurityPage() {
  return (
    <>
      <PageIntro
        title="Security"
        lead="Connect is not live yet, so no one's personal data is stored. This page lists what is in place now and what is planned, without claims we cannot back up."
      />
      <Section title="In place today">
        <ul className="max-w-3xl space-y-3">
          {inPlace.map((item) => (
            <li key={item} className="flex items-start gap-3">
              <Badge tone="success">Done</Badge>
              <span className="text-text-2">{item}</span>
            </li>
          ))}
        </ul>
      </Section>
      <Section title="Planned before anyone can sign up" className="border-t border-border-subtle">
        <ul className="max-w-3xl space-y-3">
          {planned.map((item) => (
            <li key={item} className="flex items-start gap-3">
              <Badge>Planned</Badge>
              <span className="text-text-2">{item}</span>
            </li>
          ))}
        </ul>
        <p className="mt-6 max-w-3xl text-sm text-muted">
          Connect holds no security certifications. We will not claim any until an independent
          auditor has granted them.
        </p>
      </Section>
      <Section id="report" title="Report a weakness" className="border-t border-border-subtle">
        <Prose>
          <p>
            If you think you have found a security problem, please tell us privately first:{" "}
            <ContactAddress kind="security" />
          </p>
          <p>
            Please include what you found, how to reproduce it, and what someone could do with it.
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
      </Section>
    </>
  );
}
