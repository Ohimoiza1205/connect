import type { Metadata } from "next";
import Link from "next/link";
import { ContactAddress } from "@/components/site/contact-address";
import { Badge, PageIntro, Prose, Section } from "@/components/site/page";
import { TwoViews } from "@/components/site/two-views";

export const metadata: Metadata = {
  title: "Security",
  description:
    "What our staff can see, how Connect is protected today, and how to report a weakness.",
};

/** Only measures that exist in the code today. Update as phases add more (docs/SECURITY.md). */
const promises = [
  {
    title: "Nobody is watching you read this.",
    text: "No third-party scripts, analytics, trackers or ads. Even the fonts and videos come from Connect itself. If a page breaks, your browser tells our own server which kind of page and what went wrong, never who you are.",
  },
  {
    title: "There is no password to steal.",
    text: "You sign in with a one-time code. Codes are stored scrambled, last 10 minutes and stop working after 5 wrong tries.",
  },
];

const inPlace = [
  "Our server checks every request, and refuses unless a rule allows it.",
  "The key to a call or a board runs out within 10 minutes.",
  "You can sign out any of your devices from any other.",
  "Only Connect's own pages can ask for your camera.",
  "Under 18, only people in your classes can message you.",
  "You can report anyone you meet: in a call, a class or a conversation.",
  "Staff sign in with two steps, and what they change is logged.",
  "Every change is checked for leaked keys, and for known weaknesses in the software we build on.",
];

/** What a head teacher asks first. Keep in step with docs/SECURITY_REVIEW.md and D-012. */
const schools = [
  {
    title: "Already there",
    items: [
      "Under 18, messages come only from people in the same class.",
      "At 12, a parent or guardian approves the account first, and can take that back.",
      "Guests cannot join a class call.",
      "Whoever a teacher removes stays out until a teacher lets them back in.",
      "Our staff tools cannot open classwork, files or boards.",
    ],
  },
  {
    title: "Still missing",
    items: [
      "An agreement a school can sign",
      "Policies approved by a lawyer",
      "A public answer to where data is kept",
      "A virus scan for files that pupils hand in",
    ],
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
        title="What we can see, and what we cannot."
        lead="Here is one call, seen from two places."
      />
      <Section className="pt-0 pb-6">
        <TwoViews />
        <div className="mt-8 grid gap-x-12 gap-y-4 text-[1.0625rem] leading-relaxed text-text-2 md:grid-cols-2">
          <p>
            <strong className="font-semibold text-text">What this does not promise.</strong> Calls
            are encrypted on their way to and from our server, not end to end. Whoever runs our
            servers could technically reach what is on them. Our staff tools cannot.
          </p>
          <details className="views-more">
            <summary>What can staff see about my account?</summary>
            <p>
              Your name, email, whether your account is active, when you joined and last signed in,
              how you sign in, your devices, time zone, whether you are under 18 and a parent&apos;s
              approval, the policies you accepted, recent account events, and when we last emailed
              you and whether it arrived at your mail service. If someone reports you, also the
              reason, where you met and any messages they choose to include.
            </p>
          </details>
        </div>
      </Section>
      <Section className="pt-10">
        <ul>
          {promises.map((p) => (
            <li key={p.title} className="print-row">
              <h2 className="site-h2-stop">{p.title}</h2>
              <p className="max-w-lg text-[1.0625rem] leading-relaxed text-text-2">{p.text}</p>
            </li>
          ))}
        </ul>
      </Section>
      <Section title="Working today" className="pt-16">
        <ul className="grid gap-x-12 text-[1.0625rem] md:grid-cols-2">
          {inPlace.map((item) => (
            <li key={item} className="border-t border-border-subtle py-4">
              {item}
            </li>
          ))}
        </ul>
      </Section>
      <Section id="schools" className="scroll-mt-16 pt-16">
        <div className="page-split border-t border-border pt-10">
          <div>
            <h2 className="site-h2-stop">Ready for a school? Not yet.</h2>
            <p className="mt-4 max-w-sm text-[1.0625rem] leading-relaxed text-text-2">
              Please do not put pupils on Connect, at a school or as a tutor, until what is missing
              is done.
            </p>
          </div>
          <div className="grid gap-x-12 gap-y-10 text-[1.0625rem] sm:grid-cols-2">
            {schools.map((part) => (
              <div key={part.title}>
                <h3 className="font-semibold">{part.title}</h3>
                <ul className="mt-2">
                  {part.items.map((item) => (
                    <li key={item} className="border-b border-border-subtle py-3 text-text-2">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </Section>
      <Section title="Planned before launch" className="pt-16">
        <ul className="max-w-3xl space-y-3">
          {planned.map((item) => (
            <li
              key={item}
              className="flex flex-wrap items-start gap-x-3 gap-y-1 text-text-2 sm:flex-nowrap"
            >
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
