import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { CaptionsDemo, MarkingDemo, PadDemo, RoomsDemo } from "@/components/site/feature-demos";
import { PageIntro } from "@/components/site/page";
import { fairUseLimits, productAreas } from "@/content/features";

export const metadata: Metadata = {
  title: "Features",
  description:
    "Meetings, whiteboards, classes and homework in one free app, with small samples to try.",
};

const demos: Record<string, ReactNode> = {
  meet: (
    <div className="grid gap-x-6 gap-y-12 md:grid-cols-2">
      <CaptionsDemo />
      <RoomsDemo />
    </div>
  ),
  whiteboard: <PadDemo />,
  classroom: <MarkingDemo />,
};

export default function FeaturesPage() {
  return (
    <>
      <PageIntro
        title="Everything in it, and a few things to try."
        lead="All of this works in our test version today. The samples on this page work too."
      >
        <nav aria-label="On this page" className="mt-8">
          <ul className="flex flex-wrap gap-x-6 gap-y-1">
            {[
              ...productAreas.map((a) => ({ id: a.id, name: a.name })),
              { id: "fair-use", name: "Limits" },
            ].map((a) => (
              <li key={a.id}>
                <Link href={`#${a.id}`} className="site-link inline-block py-1.5">
                  {a.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </PageIntro>

      {productAreas.map((area) => (
        <section
          key={area.id}
          id={area.id}
          aria-labelledby={`${area.id}-title`}
          className="mx-auto w-full max-w-7xl scroll-mt-16 px-5 pt-14 pb-4 sm:pt-20 lg:px-8"
        >
          <div>
            <div className="max-w-2xl">
              <h2 id={`${area.id}-title`} className="site-h2">
                {area.title}
              </h2>
              <p className="mt-4 text-[1.0625rem] leading-relaxed text-text-2 sm:text-[1.1875rem]">
                {area.summary}
              </p>
            </div>
            {demos[area.id] ? <div className="mt-10">{demos[area.id]}</div> : null}
            <div className="mt-10">
              <ul className="grid gap-x-10 border-t border-border-subtle sm:grid-cols-2 lg:grid-cols-3">
                {area.items.map((item) => (
                  <li key={item} className="border-b border-border-subtle py-3.5">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      ))}

      <section
        id="fair-use"
        aria-labelledby="fair-use-title"
        className="mx-auto w-full max-w-7xl scroll-mt-16 px-5 pt-16 pb-28 sm:pt-24 lg:px-8"
      >
        <div className="page-split border-t border-border pt-10">
          <div>
            <h2 id="fair-use-title" className="site-h2-stop">
              The same limits for everyone.
            </h2>
            <p className="mt-4 text-[1.0625rem] leading-relaxed text-text-2">
              Connect is free, so a few limits keep it running. Paying to lift them is not an
              option, for anyone.
            </p>
          </div>
          <table className="w-full self-start text-left">
            <caption className="sr-only">Limits</caption>
            <thead className="sr-only">
              <tr>
                <th scope="col">What</th>
                <th scope="col">Limit</th>
              </tr>
            </thead>
            <tbody>
              {fairUseLimits.map((row) => (
                <tr key={row.resource} className="border-b border-border-subtle">
                  <th scope="row" className="py-4 pr-4 font-normal">
                    {row.resource}
                  </th>
                  <td className="py-4 font-medium">{row.limit}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
