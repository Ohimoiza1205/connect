import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro, Section } from "@/components/site/page";
import { photos } from "@/components/site/media";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "About",
  description: "Why Connect exists, what it promises, and where it is today.",
};

const facts = [
  {
    label: "Where we are",
    value:
      "Built and in testing. Meetings, whiteboards and classes all work today in our test version. The public cannot use it yet.",
  },
  { label: "Who runs it", value: site.legalStatus },
  { label: "What it costs", value: "Nothing. No feature will ever need a payment." },
  {
    label: "Who can use it",
    value:
      "Accounts are for ages 12 and over. At 12, a parent or guardian approves it first. Guests can join a call without an account.",
  },
  {
    label: "What we will not do",
    value: "Show ads, sell data, or train AI on what you say or share.",
  },
];

export default function AboutPage() {
  return (
    <>
      <PageIntro
        title="It should be easy to be in the same room."
        lead="Seeing family, teaching a class and working through a problem together are the same thing: people looking at one page. Often that takes three apps and three accounts. Connect is one, and it is free."
      />
      <div className="mx-auto w-full max-w-7xl px-5 lg:px-8">
        {/* eslint-disable-next-line @next/next/no-img-element -- photo we serve ourselves, already sized */}
        <img
          src={photos.family.src}
          alt={photos.family.alt}
          width={1200}
          height={675}
          className="aspect-[4/3] w-full rounded-2xl object-cover sm:aspect-[21/9]"
        />
      </div>
      <Section className="pt-16 pb-24 sm:pt-24">
        <dl>
          {facts.map((f) => (
            <div
              key={f.label}
              className="grid gap-1.5 border-t border-border py-6 last:border-b sm:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] sm:gap-8"
            >
              <dt className="text-xl font-semibold tracking-tight">{f.label}</dt>
              <dd className="max-w-2xl text-[1.0625rem] leading-relaxed text-text-2">{f.value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-10 text-[1.0625rem] text-text-2">
          Questions about any of this?{" "}
          <Link href="/contact" className="site-link">
            Write to us
          </Link>
        </p>
      </Section>
    </>
  );
}
