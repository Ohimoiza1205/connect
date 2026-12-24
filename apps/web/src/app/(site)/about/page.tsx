import type { Metadata } from "next";
import Link from "next/link";
import { Section } from "@/components/site/page";
import { photos } from "@/components/site/media";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "About",
  description: "Why Connect exists, what it promises, and where it is today.",
};

const facts = [
  { label: "Status", value: "In testing. Not open to the public yet." },
  { label: "Who runs it", value: site.legalStatus },
  { label: "Price", value: "Free. No paid features." },
  { label: "Age", value: "12 and over. At 12, a parent approves it first." },
  { label: "Never", value: "Ads, selling data, or training AI on what you say or share." },
];

export default function AboutPage() {
  return (
    <>
      <div className="mx-auto grid w-full max-w-7xl items-start gap-x-14 gap-y-10 px-5 pt-12 sm:pt-20 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:px-8">
        <div>
          <h1 className="site-h1">It should be easy to be in the same room.</h1>
          <p className="mt-5 text-[1.0625rem] leading-relaxed text-pretty text-text-2 sm:text-[1.1875rem]">
            Calls, whiteboards and classes in one free app.
          </p>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element -- photo we serve ourselves, already sized */}
        <img
          src={photos.family.src}
          alt={photos.family.alt}
          width={1200}
          height={675}
          className="aspect-[4/3] w-full rounded-[1.25rem] object-cover"
        />
      </div>
      <Section className="pt-16 pb-24 sm:pt-24">
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {facts.map((f) => (
            <div key={f.label} className="tint p-7 lg:last:col-span-2 lg:p-8">
              <dt className="text-xl font-semibold tracking-tight">{f.label}</dt>
              <dd className="mt-2 text-[1.0625rem] text-text-2">{f.value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-10 text-[1.0625rem] text-text-2">
          <Link href="/contact" className="site-link">
            Contact us
          </Link>
        </p>
      </Section>
    </>
  );
}
