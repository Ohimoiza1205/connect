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
              ...productAreas.filter((a) => demos[a.id]).map((a) => ({ id: a.id, name: a.name })),
              { id: "everything", name: "The whole list" },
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

      {productAreas
        .filter((a) => demos[a.id])
        .map((area) => (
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
              <div className="mt-10">{demos[area.id]}</div>
            </div>
          </section>
        ))}

      <section
        id="everything"
        aria-labelledby="everything-title"
        className="mx-auto w-full max-w-7xl scroll-mt-16 px-5 pt-16 pb-4 sm:pt-24 lg:px-8"
      >
        <h2 id="everything-title" className="site-h2">
          The whole list.
        </h2>
        <div className="mt-10">
          {productAreas.map((area) => (
            <div
              key={area.id}
              className="grid gap-x-8 gap-y-3 border-t border-border py-7 md:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]"
            >
              <h3 className="text-xl font-semibold tracking-tight">{area.name}</h3>
              <ul className="text-[1.0625rem] text-text-2">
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
