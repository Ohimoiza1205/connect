import type { Metadata } from "next";
import { PageIntro, Section } from "@/components/site/page";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "About",
  description: "Why Connect exists and the principles it is built on.",
};

const beliefs = [
  { title: "Free for everyone", text: "No feature is ever locked behind a payment." },
  { title: "Simple first", text: "Clear words and large buttons, so anyone can use it." },
  {
    title: "Private by default",
    text: "No ads, no data sales, and no AI training on your content without your opt-in.",
  },
];

export default function AboutPage() {
  const facts = [
    { label: "Status", value: "In development, not launched" },
    { label: "Organisation", value: site.legalStatus },
    { label: "Price", value: "Free" },
    { label: "Minimum age", value: "12, and under 13 only with a parent or guardian" },
  ];
  return (
    <>
      <PageIntro
        eyebrow="About"
        title="One place to meet, teach and learn."
        lead="Most people juggle a video app, a class app and a whiteboard app, each with its own account and paywall. Connect puts them together, for free."
      />
      <Section title="What we believe">
        <ul className="grid gap-10 sm:grid-cols-3 sm:gap-8">
          {beliefs.map((b) => (
            <li key={b.title} className="border-t-2 border-text pt-5">
              <h3 className="text-lg font-semibold">{b.title}</h3>
              <p className="mt-2 text-text-2">{b.text}</p>
            </li>
          ))}
        </ul>
      </Section>
      <Section title="Facts" className="pb-24">
        <dl className="divide-y divide-border-subtle border-y border-border-subtle">
          {facts.map((f) => (
            <div key={f.label} className="grid gap-1 py-4 sm:grid-cols-[14rem_1fr]">
              <dt className="text-muted">{f.label}</dt>
              <dd>{f.value}</dd>
            </div>
          ))}
        </dl>
      </Section>
    </>
  );
}
