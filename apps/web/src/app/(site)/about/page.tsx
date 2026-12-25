import type { Metadata } from "next";
import Link from "next/link";
import { Section } from "@/components/site/page";
import { photos } from "@/components/site/media";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "About",
  description: "What Connect is, who runs it, and where it is today.",
};

export default function AboutPage() {
  return (
    <>
      <div className="mx-auto w-full max-w-7xl px-5 pt-12 sm:pt-20 lg:px-8">
        <div className="max-w-4xl">
          <h1 className="site-h1">About Connect</h1>
          <p className="mt-5 text-[1.0625rem] leading-relaxed text-pretty text-text-2 sm:text-[1.1875rem]">
            Video meetings with a whiteboard everyone can draw on.
          </p>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element -- photo we serve ourselves, already sized */}
        <img
          src={photos.hello.src}
          alt={photos.hello.alt}
          width={2400}
          height={1600}
          className="mt-10 aspect-[4/3] w-full rounded-[1.25rem] object-cover object-[50%_35%] sm:mt-14 sm:aspect-[21/10]"
        />
      </div>
      <Section className="pt-10 pb-24 sm:pt-14">
        <div className="max-w-3xl space-y-5 text-[1.1875rem] leading-relaxed text-pretty sm:text-[1.375rem]">
          <p>
            Connect is free, with no paid features and no ads. We do not sell data, and we do not
            train AI on what you say or share.
          </p>
          <p>
            It is in testing and not open to the public yet. {site.legalStatus} It is for people
            aged 12 and over. At 12, a parent approves the account.
          </p>
        </div>
        <p className="mt-10">
          <Link href="/contact" className="site-button site-button-lg">
            Contact us
          </Link>
        </p>
      </Section>
    </>
  );
}
