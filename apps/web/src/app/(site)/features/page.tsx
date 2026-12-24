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
            className="mx-auto w-full max-w-7xl scroll-mt-16 px-5 pt-14 pb-4 sm:pt-20 lg:px-8"
          >
            <div>
              <div className="max-w-2xl">
                <h2 id={`${area.id}-title`} className="site-h2">
                  {area.title}
                </h2>
              </div>
              <div className="mt-10">{demos[area.id]}</div>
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
        <div className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {productAreas.map((area) => (
            <div key={area.id} className={cn("tint p-7", TINTS[area.id])}>
              <h3 className="text-xl font-semibold tracking-tight">{area.name}</h3>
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
        <div className="page-split">
          <div>
            <h2 id="fair-use-title" className="site-h2-stop">
              Limits
            </h2>
            <p className="mt-4 text-[1.0625rem] leading-relaxed text-text-2">
              The same for everyone.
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
