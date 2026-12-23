import type { Metadata } from "next";
import { ContactAddress } from "@/components/site/contact-address";
import { PageIntro, Prose, Section } from "@/components/site/page";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Accessibility",
  description: "Connect's accessibility goal, how it is checked, and known gaps.",
};

export default function AccessibilityPage() {
  return (
    <>
      <PageIntro
        title="Accessibility statement"
        lead="Connect should work for everyone, including people who use a keyboard, a screen reader, zoom or captions."
      />
      <Section className="pb-24">
        <Prose>
          <h2 className="text-xl font-semibold text-text">Our goal</h2>
          <p>
            We aim to meet the Web Content Accessibility Guidelines (WCAG) 2.2 at level AA across
            the website and the app. Keyboard and screen reader support count as part of every
            feature, not as extras.
          </p>
          <h2 className="text-xl font-semibold text-text">How we check</h2>
          <ul>
            <li>
              Every page of this website is scanned automatically for WCAG problems on every code
              change.
            </li>
            <li>All colour pairs in our design were checked for contrast.</li>
            <li>The app follows your system settings for dark mode and reduced motion.</li>
            <li>
              Every page of this website starts with a &quot;Skip to content&quot; link and works
              without a mouse.
            </li>
          </ul>
          <h2 className="text-xl font-semibold text-text">Known gaps</h2>
          <ul>
            <li>
              Automated scans find only some problems. No person with a disability has tested the
              site yet, and no independent audit has been done.
            </li>
            <li>
              The website has small working samples of Connect. All of them work with a keyboard,
              except free drawing with the pen, which needs a mouse, finger or stylus. Nothing on
              the website depends on it.
            </li>
          </ul>
          <h2 className="text-xl font-semibold text-text">Tell us about a barrier</h2>
          <p>
            If something gets in your way, please tell us and we will fix it:{" "}
            <ContactAddress kind="general" />
          </p>
          <p className="text-sm text-muted">Last reviewed {site.updated}.</p>
        </Prose>
      </Section>
    </>
  );
}
