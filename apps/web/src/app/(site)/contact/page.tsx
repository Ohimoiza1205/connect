import type { Metadata } from "next";
import Link from "next/link";
import { ContactAddress } from "@/components/site/contact-address";
import { PageIntro, Section } from "@/components/site/page";

export const metadata: Metadata = {
  title: "Contact",
  description: "How to reach the people building Connect.",
};

export default function ContactPage() {
  return (
    <>
      <PageIntro
        eyebrow="Contact"
        title="Talk to us."
        lead="Questions, ideas and problems are all welcome."
      />
      <Section className="pb-24">
        <div className="grid gap-6 sm:grid-cols-2">
          <div className="rounded-xl border border-border-subtle p-7">
            <h2 className="text-lg font-semibold">Email</h2>
            <p className="mt-2 text-text-2">For questions, ideas and feedback.</p>
            <p className="mt-5 font-medium">
              <ContactAddress kind="general" />
            </p>
          </div>
          <div className="rounded-xl border border-border-subtle p-7">
            <h2 className="text-lg font-semibold">Security problems</h2>
            <p className="mt-2 text-text-2">
              Found a weakness? Please tell us privately so we can fix it first.
            </p>
            <p className="mt-5">
              <Link href="/security#report" className="font-medium text-accent hover:underline">
                How to report it <span aria-hidden="true">→</span>
              </Link>
            </p>
          </div>
        </div>
        <p className="mt-8 text-sm text-muted">
          Connect has no postal address or phone line yet. We will list one once it legally exists.
        </p>
      </Section>
    </>
  );
}
