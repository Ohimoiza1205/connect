import type { Metadata } from "next";
import Link from "next/link";
import { ContactAddress } from "@/components/site/contact-address";
import { PageIntro, Prose, Section } from "@/components/site/page";

export const metadata: Metadata = {
  title: "Contact",
  description: "How to reach the people building Connect.",
};

export default function ContactPage() {
  return (
    <>
      <PageIntro
        title="Contact"
        lead="Questions, ideas or problems with this website are welcome."
      />
      <Section>
        <Prose>
          <h2 className="text-xl font-semibold text-text">Email</h2>
          <p>
            <ContactAddress kind="general" />
          </p>
          <p>
            Connect does not have a postal address or phone line. It will only list one once one
            legally exists.
          </p>
          <h2 className="text-xl font-semibold text-text">Security problems</h2>
          <p>
            If you found a security weakness, please follow the steps on the{" "}
            <Link href="/security#report">Security page</Link> so it can be fixed before it is
            shared.
          </p>
        </Prose>
      </Section>
    </>
  );
}
