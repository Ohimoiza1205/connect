import type { Metadata } from "next";
import Link from "next/link";
import { Section } from "@/components/site/page";
import { photos } from "@/components/site/media";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "About",
  description: "What Connect is, who runs it, and where it is today.",
};

const facts = [
  { label: "Status", value: "In testing, not open to the public yet." },
  { label: "Company", value: site.legalStatus },
  { label: "Price", value: "Free. No paid features." },
  { label: "Age", value: "12 and over. At 12, a parent approves the account." },
  { label: "Data", value: "No ads, no selling data, and no AI training on what you say or share." },
];

export default function AboutPage() {
  return (
    <>
      <div className="mx-auto w-full max-w-7xl px-5 pt-12 sm:pt-20 lg:px-8">
        <div className="max-w-4xl">
          <h1 className="site-h1">About Connect</h1>
          <p className="mt-5 text-[1.0625rem] leading-relaxed text-pretty text-text-2 sm:text-[1.1875rem]">
            One free app for meetings, whiteboards and classes, made for families, teachers and
            small teams.
          </p>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element -- photo we serve ourselves, already sized */}
        <img
          src={photos.homework.src}
          alt={photos.homework.alt}
          width={1600}
          height={1067}
          className="mt-10 aspect-[4/3] w-full rounded-[1.25rem] object-cover object-[50%_35%] sm:mt-14 sm:aspect-[21/10]"
        />
      </div>
      <Section className="pt-16 pb-24 sm:pt-24">
        <dl className="grid gap-x-12 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {facts.map((f) => (
            <div key={f.label} className="max-w-md">
              <dt className="site-h3">{f.label}</dt>
              <dd className="mt-2 text-[1.0625rem] text-text-2">{f.value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-12">
          <Link href="/contact" className="site-button site-button-lg">
            Contact us
          </Link>
        </p>
      </Section>
    </>
  );
}
