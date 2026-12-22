import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { MotionToggle } from "@/components/site/motion-toggle";
import { PageIntro } from "@/components/site/page";
import { BoardShot, ClassShot, MeetingShot } from "@/components/site/shots";
import { fairUseLimits, productAreas } from "@/content/features";
import { cn } from "@/lib/cn";

export const metadata: Metadata = {
  title: "Features",
  description: "Meetings, whiteboards, classes and assignments in one free app.",
};

const pictures: Record<string, ReactNode> = {
  meet: <MeetingShot lobby={false} />,
  whiteboard: <BoardShot />,
  classroom: <ClassShot />,
};

function Check() {
  return (
    <svg viewBox="0 0 20 20" className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden="true">
      <path
        fill="currentColor"
        d="M10 1.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zm-1.2 12.1L5.1 9.9l1.2-1.2 2.5 2.5 4.9-4.9 1.2 1.2-6.1 6.1z"
      />
    </svg>
  );
}

export default function FeaturesPage() {
  return (
    <>
      <PageIntro
        eyebrow="Features"
        title="Everything you need to meet, teach and work together."
        lead="All of this works today in our test builds. Connect opens to the public later."
      >
        <nav aria-label="On this page" className="mt-8">
          <ul className="flex flex-wrap gap-2">
            {[
              ...productAreas.map((a) => ({ id: a.id, name: a.name })),
              { id: "fair-use", name: "Fair use" },
            ].map((a) => (
              <li key={a.id}>
                <Link
                  href={`#${a.id}`}
                  className="inline-flex h-9 items-center rounded-full border border-border-subtle px-4 text-sm text-text-2 hover:border-border hover:text-text"
                >
                  {a.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <MotionToggle className="-ml-2 mt-6" />
      </PageIntro>

      {productAreas.map((area, i) => {
        const picture = pictures[area.id];
        return (
          <section
            key={area.id}
            id={area.id}
            aria-labelledby={`${area.id}-title`}
            className={cn("scroll-mt-16 py-20 sm:py-24", i % 2 === 0 ? "bg-white" : "bg-surface")}
          >
            <div className="mx-auto w-full max-w-7xl px-5 lg:px-8">
              <div className="max-w-2xl">
                <p className="text-sm font-medium text-accent">{area.name}</p>
                <h2
                  id={`${area.id}-title`}
                  className="mt-3 text-3xl font-semibold tracking-[-0.025em] text-balance sm:text-4xl"
                >
                  {area.title}
                </h2>
                <p className="mt-4 text-lg text-text-2">{area.summary}</p>
              </div>
              {picture ? <div className="mt-12">{picture}</div> : null}
              <ul className="mt-12 grid gap-x-10 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
                {area.items.map((item) => (
                  <li key={item} className="flex gap-3">
                    <Check />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </section>
        );
      })}

      <section
        id="fair-use"
        aria-labelledby="fair-use-title"
        className="scroll-mt-16 border-t border-border-subtle bg-white py-20 sm:py-24"
      >
        <div className="mx-auto grid w-full max-w-7xl gap-10 px-5 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-5">
            <p className="text-sm font-medium text-accent">Fair use</p>
            <h2
              id="fair-use-title"
              className="mt-3 text-3xl font-semibold tracking-[-0.025em] sm:text-4xl"
            >
              Free, with the same limits for everyone.
            </h2>
            <p className="mt-4 text-lg text-text-2">
              No feature will ever need a paid plan. These limits are proposals until we measure
              real use.
            </p>
          </div>
          <table className="w-full self-start text-left lg:col-span-7">
            <caption className="sr-only">Proposed fair-use limits</caption>
            <thead>
              <tr className="border-b border-border">
                <th scope="col" className="py-3 pr-4 text-sm font-medium text-muted">
                  What
                </th>
                <th scope="col" className="py-3 text-sm font-medium text-muted">
                  Proposed limit
                </th>
              </tr>
            </thead>
            <tbody>
              {fairUseLimits.map((row) => (
                <tr key={row.resource} className="border-b border-border-subtle">
                  <td className="py-4 pr-4">{row.resource}</td>
                  <td className="py-4 text-text-2">{row.limit}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
