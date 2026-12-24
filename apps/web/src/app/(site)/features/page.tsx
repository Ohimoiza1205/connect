import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { CaptionsDemo, MarkingDemo, PadDemo, RoomsDemo } from "@/components/site/feature-demos";
import { TodoDemo } from "@/components/site/todo-demo";
import { PageIntro } from "@/components/site/page";
import { fairUseLimits, productAreas } from "@/content/features";
import { cn } from "@/lib/cn";

export const metadata: Metadata = {
  title: "Features",
  description:
    "Meetings, whiteboards, classes and homework in one free app, with small samples to try.",
};

const demos: Record<string, ReactNode> = {
  meet: (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-12 md:grid-cols-2">
      <CaptionsDemo />
      <RoomsDemo />
      <div className="md:col-span-2">
        <TodoDemo />
      </div>
    </div>
  ),
  whiteboard: <PadDemo />,
  classroom: <MarkingDemo />,
};

const TINTS: Record<string, string> = {
  meet: "tint-blue",
  whiteboard: "tint-yellow",
  classroom: "tint-green",
};

export default function FeaturesPage() {
  return (
    <>
      <PageIntro title="Everything in Connect." />

      {productAreas
        .filter((a) => demos[a.id])
        .map((area) => (
          <section
            key={area.id}
            id={area.id}
            aria-labelledby={`${area.id}-title`}
            className="mx-auto w-full max-w-7xl scroll-mt-16 px-3 pt-4 sm:px-5 sm:pt-5 lg:px-8"
          >
            <div className={cn("tint px-3.5 py-9 sm:p-10 lg:p-14", TINTS[area.id])}>
              <h2 id={`${area.id}-title`} className="site-h2 max-w-3xl">
                {area.title}
              </h2>
              <div className="mt-8 sm:mt-10">{demos[area.id]}</div>
              {area.id === "classroom" ? (
                <p className="mt-6 text-[1.0625rem] text-text-2">
                  Not ready for teaching children yet.{" "}
                  <Link href="/security#schools" className="site-link">
                    See why
                  </Link>
                </p>
              ) : null}
            </div>
          </section>
        ))}

      <section
        id="everything"
        aria-labelledby="everything-title"
        className="mx-auto w-full max-w-7xl scroll-mt-16 px-5 pt-16 pb-4 sm:pt-24 lg:px-8"
      >
        <h2 id="everything-title" className="site-h2">
          All features
        </h2>
        <div className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {productAreas.map((area) => (
            <div key={area.id}>
              <h3 className="site-h3">
                <span
                  aria-hidden="true"
                  className={cn(
                    "mr-2.5 inline-block size-3.5 rounded-full bg-border",
                    TINTS[area.id],
                  )}
                />
                {area.name}
              </h3>
              <ul className="mt-3 text-[1.0625rem] text-text-2">
                {area.items.map((item) => (
                  <li key={item} className="py-1.5">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section
        id="fair-use"
        aria-labelledby="fair-use-title"
        className="mx-auto w-full max-w-7xl scroll-mt-16 px-5 pt-16 pb-28 sm:pt-24 lg:px-8"
      >
        <h2 id="fair-use-title" className="site-h2">
          Limits. <span className="site-soft">The same for everyone.</span>
        </h2>
        <dl className="mt-10 grid gap-x-10 gap-y-9 sm:grid-cols-2 lg:grid-cols-4">
          {fairUseLimits.map((row) => (
            <div key={row.resource} className="flex flex-col-reverse justify-end">
              <dt className="mt-1 text-[1.0625rem] text-text-2">{row.resource}</dt>
              <dd className="site-h3">{row.limit}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}
