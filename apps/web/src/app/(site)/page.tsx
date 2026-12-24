import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { AutoVideo } from "@/components/site/auto-video";
import { JoinForm } from "@/components/site/join-form";
import { Drawing } from "@/components/site/lesson/drawing";
import { Keepsake } from "@/components/site/lesson/keepsake";
import { Lesson } from "@/components/site/lesson/lesson";
import { scenes } from "@/components/site/lesson/scenes";
import { LessonProvider } from "@/components/site/lesson/state";
import { clips, photos } from "@/components/site/media";
import { cn } from "@/lib/cn";

export const metadata: Metadata = {
  title: { absolute: "Connect: meetings, whiteboards and classes in one place" },
  description:
    "Video calls with a shared whiteboard and a classroom built in. Free for everyone, right in your browser.",
};

/*
 * Home page (D-079): one claim and one button, a sample call to try, the three products as
 * pictures, one photo, four facts, and a board that is the visitor's to draw on.
 */
export default function HomePage() {
  return (
    <LessonProvider>
      <section aria-labelledby="hero-title" className="site-section pt-10! sm:pt-16!">
        <div className="mx-auto max-w-4xl text-center">
          <h1 id="hero-title" className="site-h1">
            Meetings, whiteboards and classes in one place.
          </h1>
          <p className="mt-5 text-[1.0625rem] text-text-2 sm:text-[1.25rem]">
            Free for everyone, right in your browser.
          </p>
          <div className="mx-auto mt-8 flex max-w-xl flex-col gap-3 sm:flex-row sm:items-end">
            <Link href="/sign-up?for=meeting" className="site-button site-button-lg shrink-0">
              Start a meeting
            </Link>
            <JoinForm bare className="text-left" />
          </div>
        </div>
        <div className="mt-12 sm:mt-14">
          <Lesson />
        </div>
      </section>
      <Products />
      <AnyAge />
      <Facts />
      <section aria-labelledby="closing-title" className="site-section site-section-last">
        <div className="tint px-5 py-8 sm:p-12 lg:p-14">
          {" "}
          <Keepsake />{" "}
        </div>
      </section>
    </LessonProvider>
  );
}

const products: { href: string; name: string; text: string; tint: string; picture: ReactNode }[] = [
  {
    href: "/features#meet",
    name: "Meetings",
    text: "One link. Nothing to install.",
    tint: "tint-blue",
    picture: (
      <div className="grid h-full grid-cols-2 gap-1.5 p-1.5">
        {[clips.host, clips.lena, clips.leo, clips.ana].map((c) => (
          <span key={c.id} className="relative overflow-hidden rounded-lg">
            <AutoVideo clip={c} still />
          </span>
        ))}
      </div>
    ),
  },
  {
    href: "/features#whiteboard",
    name: "Whiteboard",
    text: "Draw together, live.",
    tint: "tint-yellow",
    picture: (
      <Drawing
        scene={scenes.team}
        slices={["guest", "you", "you", null]}
        strokes={[]}
        label="A whiteboard where two people planned lunch"
      />
    ),
  },
  {
    href: "/features#classroom",
    name: "Classes",
    text: "Lessons, homework and grades.",
    tint: "tint-green",
    picture: <AutoVideo clip={clips.teacher} still />,
  },
];

function Products() {
  return (
    <section aria-labelledby="products-title" className="site-section">
      <h2 id="products-title" className="site-h2 text-center">
        One app for all of it.
      </h2>
      <ul className="mt-10 grid gap-5 sm:mt-12 md:grid-cols-3">
        {products.map((p) => (
          <li key={p.name}>
            <Link href={p.href} className={cn("tint product h-full", p.tint)}>
              <h3 className="text-2xl font-semibold tracking-tight">{p.name}</h3>
              <p className="mt-1 text-[1.0625rem] text-text-2">{p.text}</p>
              <div className="product-picture">{p.picture}</div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function AnyAge() {
  return (
    <section
      aria-labelledby="age-title"
      className="site-section grid items-center gap-x-16 gap-y-8 md:grid-cols-2"
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- photo we serve ourselves, already sized */}
      <img
        src={photos.family.src}
        alt={photos.family.alt}
        width={1200}
        height={675}
        loading="lazy"
        className="aspect-[4/3] w-full rounded-[1.25rem] object-cover"
      />
      <div>
        <h2 id="age-title" className="site-h2">
          Easy at any age.
        </h2>
        <p className="mt-4 text-[1.0625rem] text-text-2 sm:text-[1.1875rem]">
          Open the link, type your name, join.
        </p>
        <Link href="/help#practice" className="site-button site-button-lg site-button-quiet mt-7">
          Practise joining
        </Link>
      </div>
    </section>
  );
}

const facts: { label: string; href?: string; icon: string }[] = [
  {
    label: "Free for everyone",
    href: "/features#fair-use",
    icon: "M12 20.5s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.7a4.3 4.3 0 0 1 7.5 2.8c0 5.4-7.5 10-7.5 10Z",
  },
  {
    label: "No time limit",
    icon: "M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17ZM12 7.5V12l3 2",
  },
  {
    label: "No ads, no data sold",
    icon: "M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17ZM6 6l12 12",
  },
  {
    label: "Our staff tools cannot open your calls",
    href: "/security",
    icon: "M7 10.5V8a5 5 0 0 1 10 0v2.5M5.5 10.5h13v9h-13z",
  },
];

function Facts() {
  return (
    <section aria-label="What you can count on" className="site-section">
      <ul className="tint grid gap-x-8 gap-y-7 px-7 py-9 sm:grid-cols-2 lg:grid-cols-4 lg:px-10 lg:py-11">
        {facts.map((f) => (
          <li key={f.label} className="flex items-center gap-3.5">
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              className="size-7 shrink-0 text-accent"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d={f.icon} />
            </svg>
            <span className="text-[1.0625rem] font-medium">
              {f.href ? (
                <Link href={f.href} className="hover:underline">
                  {f.label}
                </Link>
              ) : (
                f.label
              )}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
