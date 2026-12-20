import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro, Prose, Section } from "@/components/site/page";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "About",
  description: "Why Connect exists and the principles it is built on.",
};

export default function AboutPage() {
  return (
    <>
      <PageIntro
        title="Why Connect exists"
        lead="People who teach and learn together juggle a video app, a class app, a whiteboard app and a messaging app, each with its own account, links and paywall. Connect puts them in one place."
      />
      <Section>
        <div className="grid gap-12 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Prose>
            <h2 className="text-xl font-semibold text-text">Who it is for</h2>
            <p>
              Families and friends who want an easy call. Tutors and teachers who want to teach
              live, share a board, set homework and give feedback without switching tools. Students
              who want one place to join a lesson, see their work and hand it in.
            </p>
            <h2 className="text-xl font-semibold text-text">How it is built</h2>
            <p>
              Connect is built for people, not for profit. It runs on free tiers of infrastructure
              for as long as it can. The free plan is the default and is what almost everyone will
              use. No feature will ever be locked behind payment.
            </p>
            <p>
              It is built in public stages. Each stage is checked before the next starts, and
              nothing is described as working until it does. You can see the current state on the{" "}
              <Link href="/status">status page</Link>.
            </p>
            <h2 className="text-xl font-semibold text-text">What we will never do</h2>
            <ul>
              <li>Sell personal data.</li>
              <li>
                Show ads, or use your meetings, messages, boards or classwork for advertising.
              </li>
              <li>Train AI models on your content without your separate, explicit opt-in.</li>
              <li>Let staff browse your private content.</li>
            </ul>
          </Prose>
          <aside
            aria-label="Facts"
            className="h-fit rounded-lg border border-border-subtle bg-surface p-5"
          >
            <h2 className="font-semibold">Facts</h2>
            <dl className="mt-3 space-y-3 text-sm">
              <div>
                <dt className="text-muted">Status</dt>
                <dd>In development, not launched</dd>
              </div>
              <div>
                <dt className="text-muted">Organisation</dt>
                <dd>{site.legalStatus}</dd>
              </div>
              <div>
                <dt className="text-muted">Price</dt>
                <dd>Free</dd>
              </div>
              <div>
                <dt className="text-muted">Minimum age</dt>
                <dd>12, and under 13 only with a parent or guardian</dd>
              </div>
            </dl>
          </aside>
        </div>
      </Section>
    </>
  );
}
