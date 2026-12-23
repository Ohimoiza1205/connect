import type { Metadata } from "next";
import { ContactAddress } from "@/components/site/contact-address";
import { HeardCall } from "@/components/site/heard-call";
import { PageIntro, Section } from "@/components/site/page";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Accessibility",
  description: "Connect's accessibility goal, how it is checked, and known gaps.",
};

/** Say only what is done, and the gaps as plainly as the goal. */
const rows = [
  {
    title: "Our goal",
    lines: [
      "WCAG 2.2, level AA, on the website and in the app. Those are the international rules for accessible websites. Keyboard and screen reader support count as part of every feature.",
    ],
  },
  {
    title: "How we check",
    lines: [
      "Every page of this website is scanned automatically for WCAG problems when it changes.",
      "It follows your browser\u2019s text size, and is tested at 150% and 200%. In the app, Settings has larger text too.",
      "It works without a mouse, and the app follows your device\u2019s setting for less motion.",
    ],
  },
  {
    title: "Known gaps",
    lines: [
      "Scans find only some problems. No person with a disability has tested Connect yet, and there has been no independent audit.",
      "Drawing by hand on the real whiteboard needs a mouse, finger or stylus. The samples on this website also take the arrow keys and Space.",
      "What is on a whiteboard is not described to a screen reader yet.",
    ],
  },
];

export default function AccessibilityPage() {
  return (
    <>
      <PageIntro
        title="Use it your way."
        lead="By keyboard, larger, or without looking. Try all three on this call."
      />
      <Section className="pt-0">
        <HeardCall />
      </Section>
      <Section className="pb-24">
        <dl>
          {rows.map((r) => (
            <div
              key={r.title}
              className="grid gap-3 border-t border-border py-8 last:border-b lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-8"
            >
              <dt className="text-xl font-semibold tracking-tight">{r.title}</dt>
              <dd className="max-w-2xl space-y-3 text-[1.0625rem] leading-relaxed text-text-2">
                {r.lines.map((l) => (
                  <p key={l}>{l}</p>
                ))}
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-10 text-[1.0625rem] text-text-2">
          Something in your way? Tell us and we will fix it: <ContactAddress kind="general" />
        </p>
        <p className="mt-3 text-sm text-muted">Last reviewed {site.updated}.</p>
      </Section>
    </>
  );
}
