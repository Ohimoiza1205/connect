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
    title: "Goal",
    lines: ["WCAG 2.2, level AA, on the website and in the app."],
  },
  {
    title: "How we check",
    lines: [
      "Automatic scans of every website page.",
      "Text at 150% and 200%.",
      "Use without a mouse.",
    ],
  },
  {
    title: "Known gaps",
    lines: [
      "No person with a disability has tested Connect yet, and there has been no independent audit.",
      "Drawing on the real whiteboard needs a mouse, finger or stylus.",
      "Whiteboards are not described to a screen reader yet.",
    ],
  },
];

export default function AccessibilityPage() {
  return (
    <>
      <PageIntro title="Use it your way." />
      <Section className="pt-0">
        <HeardCall />
      </Section>
      <Section className="pb-24">
        <dl className="grid gap-4 lg:grid-cols-3">
          {rows.map((r) => (
            <div key={r.title} className="tint p-7 lg:p-8">
              <dt className="text-xl font-semibold tracking-tight">{r.title}</dt>
              <dd className="mt-3 space-y-3 text-[1.0625rem] text-text-2">
                {r.lines.map((l) => (
                  <p key={l}>{l}</p>
                ))}
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-10 text-[1.0625rem] text-text-2">
          Something in your way? <ContactAddress kind="general" />
        </p>
        <p className="mt-3 text-sm text-muted">Last reviewed {site.updated}.</p>
      </Section>
    </>
  );
}
