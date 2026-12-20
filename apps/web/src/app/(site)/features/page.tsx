import type { Metadata } from "next";
import Image from "next/image";
import { Badge, Notice, PageIntro, Section } from "@/components/site/page";
import { fairUseLimits, productAreas } from "@/content/features";
import classMockup from "@/assets/mockups/class.webp";
import meetingMockup from "@/assets/mockups/meeting-whiteboard.webp";
import meetingOnlyMockup from "@/assets/mockups/meeting.webp";
import homeMockup from "@/assets/mockups/home.webp";

export const metadata: Metadata = {
  title: "Features",
  description: "What Connect is being built to do: meetings, classes, assignments and whiteboards.",
};

const pictures = {
  meet: {
    src: meetingOnlyMockup,
    alt: "Design mockup of a video meeting with participant tiles and controls.",
  },
  classroom: {
    src: classMockup,
    alt: "Design mockup of a class page with announcements and upcoming work.",
  },
  whiteboard: {
    src: meetingMockup,
    alt: "Design mockup of a teacher drawing on a shared whiteboard during a meeting.",
  },
  everyday: {
    src: homeMockup,
    alt: "Design mockup of the Connect home screen with today's meetings and deadlines.",
  },
} as const;

export default function FeaturesPage() {
  return (
    <>
      <PageIntro
        title="What Connect will do"
        lead="Everything below is planned and being built in stages. Nothing here is available yet, and each part will be marked when it is."
      />
      {productAreas.map((area, i) => {
        const pic = pictures[area.id as keyof typeof pictures];
        return (
          <Section
            key={area.id}
            id={area.id}
            className={i > 0 ? "border-t border-border-subtle" : undefined}
          >
            <div className="grid items-start gap-8 lg:grid-cols-2">
              <div>
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="text-2xl font-semibold tracking-tight">{area.name}</h2>
                  <Badge>{area.status}</Badge>
                </div>
                <p className="mt-3 text-lg text-text-2">{area.summary}</p>
                <ul className="mt-5 space-y-2">
                  {area.items.map((item) => (
                    <li key={item} className="flex gap-3">
                      <span
                        aria-hidden="true"
                        className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <figure className="min-w-0">
                <Image
                  src={pic.src}
                  alt={pic.alt}
                  sizes="(min-width: 1024px) 560px, 100vw"
                  className="h-auto w-full rounded-lg border border-border"
                />
                <figcaption className="mt-2 text-sm text-muted">
                  Design mockup with sample data.
                </figcaption>
              </figure>
            </div>
          </Section>
        );
      })}
      <Section id="fair-use" title="Fair-use limits" className="border-t border-border-subtle">
        <p className="mb-4 max-w-2xl text-text-2">
          Connect is free and nothing is locked behind a paid plan. A few limits keep it running on
          a small budget and apply the same to everyone. These are proposals until we measure real
          use.
        </p>
        <table className="w-full max-w-2xl text-left">
          <caption className="sr-only">Proposed fair-use limits</caption>
          <thead>
            <tr className="border-b border-border">
              <th scope="col" className="py-2 pr-4 font-semibold">
                What
              </th>
              <th scope="col" className="py-2 font-semibold">
                Proposed limit
              </th>
            </tr>
          </thead>
          <tbody>
            {fairUseLimits.map((row) => (
              <tr key={row.resource} className="border-b border-border-subtle">
                <td className="py-2 pr-4">{row.resource}</td>
                <td className="py-2 text-text-2">{row.limit}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-6 max-w-2xl">
          <Notice tone="neutral" title="No feature will ever need a paid plan">
            If a Pro plan is ever offered, it can only add capacity that costs real money (such as
            more storage) or be a way to support the project. It will never remove features from the
            free plan.
          </Notice>
        </div>
      </Section>
    </>
  );
}
