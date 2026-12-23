import type { Metadata } from "next";
import Link from "next/link";
import { ContactAddress } from "@/components/site/contact-address";
import { CopyButton } from "@/components/site/copy-button";
import { PageIntro, Section } from "@/components/site/page";
import { Sketch } from "@/components/site/sketch";
import { serverEnv } from "@/lib/env";

export const metadata: Metadata = {
  title: "Contact",
  description: "One address for questions, ideas and problems with Connect.",
};

export default function ContactPage() {
  const address = serverEnv().CONTACT_EMAIL;
  return (
    <>
      <PageIntro
        title="Talk to us."
        lead="One address for questions, ideas and problems."
        mark={<Sketch of="contact" />}
      />
      <Section className="pt-0 pb-28">
        <div className="border-y border-border py-10">
          <p className="text-[clamp(1.125rem,0.6rem+2.2vw,2.25rem)] leading-snug font-semibold tracking-tight break-words">
            <ContactAddress kind="general" />
          </p>
          {address ? (
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a href={`mailto:${address}`} className="site-button site-button-lg">
                Write an email
              </a>
              <CopyButton text={address} label="Copy address" />
            </div>
          ) : null}
        </div>
        <div className="mt-10 max-w-2xl space-y-4 text-[1.0625rem] leading-relaxed text-text-2">
          <p>
            Found a security weakness? Please{" "}
            <Link href="/security#report" className="site-link">
              report it privately
            </Link>{" "}
            so we can fix it first.
          </p>
          <p>
            Trying to join a call? The{" "}
            <Link href="/help" className="site-link">
              Help Center
            </Link>{" "}
            is quicker.
          </p>
          <p>
            Connect has no postal address or phone line yet. We will list them once it is a
            registered organisation.
          </p>
        </div>
      </Section>
    </>
  );
}
