import type { Metadata } from "next";
import Link from "next/link";
import { ContactAddress } from "@/components/site/contact-address";
import { PageIntro, Prose, Section } from "@/components/site/page";
import { TwoViews } from "@/components/site/two-views";
import { cn } from "@/lib/cn";

export const metadata: Metadata = {
  title: "Security",
  description:
    "What our staff can see, how Connect is protected today, and how to report a weakness.",
};

/** Only measures that exist in the code today. Update as phases add more (docs/SECURITY.md). */
const inPlace = [
  "No trackers, ads or third-party scripts",
  "No passwords: a one-time code by email",
  "Every request is checked by our server",
  "Sign out any device from any other",
  "Under 18, messages only from people in your classes",
  "Report anyone, from a call, a class or a message",
  "Two-step sign-in for staff, and a log of what they change",
];

/** What a head teacher asks first. Keep in step with docs/SECURITY_REVIEW.md and D-012. */
const schools = [
  "An agreement a school can sign",
  "Policies approved by a lawyer",
  "A public answer to where data is kept",
  "A virus scan for uploaded files",
];

const planned = [
  "Passkeys",
  "Encryption of stored data and backups",
  "A virus scan. Until then, open files only from people you trust",
];

export default function SecurityPage() {
  return (
    <>
      <PageIntro title="What we can see, and what we cannot." />
      <Section className="pt-0 pb-6">
        <TwoViews />
        <div className="mt-8 grid gap-x-12 gap-y-4 text-[1.0625rem] leading-relaxed text-text-2 md:grid-cols-2">
          <p>
            Calls are encrypted on their way to and from our server, not end to end. Whoever runs
            our servers could technically reach what is on them.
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
      <Section className="pt-16">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="tint tint-green p-7 md:col-span-2 lg:p-10">
            <h2 className="site-h2-stop">Working today</h2>
            <List items={inPlace} wide />
          </div>
          <div id="schools" className="tint tint-yellow scroll-mt-20 p-7 lg:p-10">
            <h2 className="site-h2-stop">Not ready for schools yet</h2>
            <p className="mt-3 text-[1.0625rem] text-text-2">
              Please do not put pupils on Connect. Still missing:
            </p>
            <List items={schools} />
          </div>
          <div className="tint p-7 lg:p-10">
            <h2 className="site-h2-stop">Planned before launch</h2>
            <p className="mt-3 text-[1.0625rem] text-text-2">
              Connect holds no security certifications.
            </p>
            <List items={planned} />
          </div>
        </div>
      </Section>
      <Section id="report" className="scroll-mt-16 pt-16 pb-28">
        <div className="page-split">
          <h2 className="site-h2-stop">Report a weakness</h2>
          <Prose>
            <p>
              Write to <ContactAddress kind="security" /> first: what you found, how to repeat it,
              and what it allows.
            </p>
            <ul>
              <li>Use only your own accounts and data.</li>
              <li>Do not slow the service down.</li>
              <li>Give us time to fix it before you share it.</li>
            </ul>
            <p>
              Do this in good faith and we will not pursue or support a complaint against you
              (draft, pending legal review). See the{" "}
              <Link href="/legal/acceptable-use">Acceptable Use Policy</Link> and{" "}
              <a href="/.well-known/security.txt">security.txt</a>.
            </p>
          </Prose>
        </div>
      </Section>
    </>
  );
}

function List({ items, wide }: { items: string[]; wide?: boolean }) {
  return (
    <ul
      className={cn(
        "mt-5 list-disc space-y-2.5 pl-5 text-[1.0625rem] marker:text-muted",
        wide && "gap-x-14 md:columns-2",
      )}
    >
      {items.map((item) => (
        <li key={item} className="break-inside-avoid">
          {item}
        </li>
      ))}
    </ul>
  );
}
