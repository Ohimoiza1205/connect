import type { Metadata } from "next";
import Link from "next/link";
import { ContactAddress } from "@/components/site/contact-address";
import { CopyButton } from "@/components/site/copy-button";
import { PageIntro } from "@/components/site/page";
import { Arrow } from "@/components/site/tour";
import { serverEnv } from "@/lib/env";

export const metadata: Metadata = {
  title: "Contact",
  description: "How to reach Connect.",
};

const support = [
  { href: "/help", label: "Help" },
  { href: "/check", label: "Camera and sound check" },
  { href: "/status", label: "System status" },
  { href: "/report", label: "Block or report someone" },
];

export default function ContactPage() {
  const address = serverEnv().CONTACT_EMAIL;
  return (
    <>
      <PageIntro title="Contact" />
      <div className="mx-auto w-full max-w-7xl px-5 pb-28 lg:px-8">
        <section aria-labelledby="general-title" className="spec">
          <h2 id="general-title" className="site-h2-stop">
            General
          </h2>
          <div>
            <p className="text-[clamp(1.125rem,0.6rem+2.2vw,2rem)] leading-snug font-semibold tracking-tight wrap-anywhere">
              <ContactAddress kind="general" />
            </p>
            {address ? (
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <a href={`mailto:${address}`} className="site-button site-button-lg">
                  Send an email
                </a>
                <CopyButton text={address} label="Copy address" />
              </div>
            ) : null}
          </div>
        </section>
        <section aria-labelledby="security-title" className="spec">
          <h2 id="security-title" className="site-h2-stop">
            Security
          </h2>
          <p>
            <Link href="/security#report" className="site-more">
              Report a vulnerability
              <Arrow />
            </Link>
          </p>
        </section>
        <section aria-labelledby="support-title" className="spec">
          <h2 id="support-title" className="site-h2-stop">
            Support
          </h2>
          <ul>
            {support.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="site-more">
                  {l.label}
                  <Arrow />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
