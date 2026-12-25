import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { AutoVideo } from "@/components/site/auto-video";
import { Film } from "@/components/site/film";
import { JoinForm } from "@/components/site/join-form";
import { Drawing } from "@/components/site/lesson/drawing";
import { Keepsake } from "@/components/site/lesson/keepsake";
import { Lesson } from "@/components/site/lesson/lesson";
import { scenes } from "@/components/site/lesson/scenes";
import { LessonProvider } from "@/components/site/lesson/state";
import { clipPoster, clips, photos, type Clip } from "@/components/site/media";
import { cn } from "@/lib/cn";

export const metadata: Metadata = {
  title: { absolute: "Connect: meetings, whiteboards and classes in one place" },
  description:
    "Video calls with a shared whiteboard and a classroom built in. Free for everyone, right in your browser.",
};

/*
 * Home page (D-081): one claim and one button, a sample call to try, a one minute film with sound
 * (D-093), the products as a mosaic of pictures in layers, one large photo, one sentence of
 * promises, and a board to draw on.
 */
export default function HomePage() {
  return (
    <LessonProvider>
      <section aria-labelledby="hero-title" className="pt-12 sm:pt-20">
        <div className="mx-auto max-w-5xl px-5 text-center">
          <h1 id="hero-title" className="site-h1 site-h1-home">
            Meetings, whiteboards and classes in one place.
          </h1>
          <p className="mt-6 text-[1.125rem] text-text-2 sm:text-[1.375rem]">
            Free for everyone, right in your browser.
          </p>
          <div className="mx-auto mt-9 flex max-w-xl flex-col gap-3 sm:flex-row sm:items-end">
            <Link href="/sign-up?for=meeting" className="site-button site-button-lg shrink-0">
              Start a meeting
            </Link>
            <JoinForm bare className="text-left" />
          </div>
          <p className="mt-6 text-[1.0625rem]">
            <a href="#film" className="site-link">
              Watch the film (1 minute)
            </a>
          </p>
        </div>
        <div className="hero-stage">
          <div className="mx-auto max-w-[76rem]">
            <Lesson />
          </div>
        </div>
      </section>
      <FilmSection />
      <Products />
      <AnyAge />
      <Promise />
      <section aria-labelledby="closing-title" className="site-section site-section-last">
        <div className="tint tint-yellow px-5 py-8 sm:p-12 lg:p-14">
          <Keepsake />
        </div>
      </section>
    </LessonProvider>
  );
}

function FilmSection() {
  return (
    <section id="film" aria-labelledby="film-title" className="site-section film-section">
      <h2 id="film-title" className="site-h2 text-center">
        Connect in one minute. <span className="site-soft">Every screen is real.</span>
      </h2>
      <Film />
      <details className="film-words">
        <summary>The film in words</summary>
        <p>
          A pencil draws the Connect logo. Six people meet in a video call and open a whiteboard,
          where all of them draw one solar system at the same time. Rough shapes turn into a neat
          house. A typed formula and a graph land on the board. A list becomes a mind map. Everyone
          adds a note and votes on it. Sixteen templates pass by, then presenting, recording,
          downloading, and the same board on a phone. &ldquo;Other apps charge for this. Here,
          it&rsquo;s free. For everyone.&rdquo;
        </p>
      </details>
    </section>
  );
}

/** A real face in a call window, with the name the way the app shows it. */
function Face({ clip, className, still }: { clip: Clip; className: string; still?: boolean }) {
  return (
    <span className={cn("layer overflow-hidden", className)}>
      <AutoVideo clip={clip} still={still} />
      <span className="stage-name">{clip.name}</span>
    </span>
  );
}

const agreed = [
  { text: "Bring the cake", who: "Sam", done: true },
  { text: "Book the table", who: "Mei", done: false },
];

const handedIn = [
  { clip: clips.leo, grade: "5/5" },
  { clip: clips.ana, grade: "4/5" },
  { clip: clips.sam, grade: "Turned in" },
];

const today = [
  { time: "10:00", what: "Team catch-up", tone: "agenda-blue" },
  { time: "16:00", what: "Homework with Grandma", tone: "agenda-yellow" },
  { time: "18:30", what: "Evening maths", tone: "agenda-green" },
];

const products: {
  href: string;
  name: string;
  text: string;
  className: string;
  picture: ReactNode;
}[] = [
  {
    href: "/features#meet",
    name: "Meetings.",
    text: "One link, nothing to install.",
    className: "tint-blue lg:col-span-7",
    picture: (
      <div className="art art-meet">
        <Face clip={clips.sam} className="art-big" />
        <Face clip={clips.lena} className="art-second" still />
        <div className="layer layer-card layer-late art-notes">
          <p className="font-semibold">To-dos</p>
          <ul className="mt-2.5 space-y-2.5">
            {agreed.map((t) => (
              <li key={t.text} className="flex items-center gap-2.5">
                <span className="art-tick" data-done={t.done}>
                  {t.done ? (
                    <svg viewBox="0 0 12 12" className="size-3">
                      <path d="M2.5 6.4 5 8.8l4.6-5.4" />
                    </svg>
                  ) : null}
                </span>
                <span className={cn("flex-1", t.done && "text-text-2 line-through")}>{t.text}</span>
                <span className="text-text-2">{t.who}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    ),
  },
  {
    href: "/features#whiteboard",
    name: "Whiteboard.",
    text: "Draw together, live.",
    className: "tint-yellow lg:col-span-5",
    picture: (
      <div className="art">
        <div className="layer art-board">
          <Drawing
            scene={scenes.team}
            slices={["guest", "you", "you", null]}
            strokes={[]}
            cursor={{ at: { x: 300, y: 330 }, name: "Mei" }}
            label="A whiteboard where two people planned lunch"
          />
        </div>
      </div>
    ),
  },
  {
    href: "/features#classroom",
    name: "Classes.",
    text: "Lessons, homework and grades.",
    className: "tint-green lg:col-span-5",
    picture: (
      <div className="art">
        {/* eslint-disable-next-line @next/next/no-img-element -- photo we serve ourselves, already sized */}
        <img
          src={photos.board.src}
          alt={photos.board.alt}
          width={1600}
          height={1067}
          loading="lazy"
          className="art-photo"
        />
        <div className="layer layer-card layer-late art-grades">
          <p className="font-semibold">Fractions homework</p>
          <ul className="mt-2.5 space-y-2">
            {handedIn.map((h) => (
              <li key={h.clip.id} className="flex items-center gap-2.5">
                <Avatar clip={h.clip} />
                <span className="flex-1">{h.clip.name}</span>
                <span className="font-medium tabular-nums">{h.grade}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    ),
  },
  {
    href: "/features#everything",
    name: "Calendar and messages.",
    text: "So nobody asks for the link.",
    className: "lg:col-span-7",
    picture: (
      <div className="art">
        <div className="layer layer-card art-agenda">
          <p className="text-lg font-semibold">Today</p>
          <ul className="mt-3 space-y-2.5">
            {today.map((e) => (
              <li key={e.time} className="flex items-center gap-4">
                <span className="w-11 text-text-2 tabular-nums">{e.time}</span>
                <span className={cn("agenda-event", e.tone)}>{e.what}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="layer-late art-chat">
          <Avatar clip={clips.ana} />
          <span className="layer layer-bubble">See you at four!</span>
        </div>
      </div>
    ),
  },
];

function Avatar({ clip }: { clip: Clip }) {
  return (
    <img src={clipPoster(clip)} alt="" width={32} height={32} loading="lazy" className="avatar" />
  );
}

function Products() {
  return (
    <section aria-labelledby="products-title" className="site-section">
      <h2 id="products-title" className="site-h2 max-w-4xl">
        One app for all of&nbsp;it.{" "}
        <span className="site-soft">Talk, draw and learn together.</span>
      </h2>
      <ul className="mt-10 grid gap-4 sm:mt-14 lg:grid-cols-12 lg:gap-5">
        {products.map((p) => (
          <li key={p.name} className={cn("tint", p.className)}>
            <Link href={p.href} className="product">
              <h3 className="product-title">
                {p.name} <span className="site-soft">{p.text}</span>
              </h3>
              <svg viewBox="0 0 24 24" aria-hidden="true" className="product-arrow">
                <path d="M7 17 17 7M8.5 7H17v8.5" />
              </svg>
              {p.picture}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function AnyAge() {
  return (
    <section aria-labelledby="age-title" className="wide-photo">
      <picture>
        <source media="(max-width: 40rem)" srcSet={photos.hello.small} />
        {}
        <img
          src={photos.hello.src}
          alt={photos.hello.alt}
          width={2400}
          height={1600}
          loading="lazy"
        />
      </picture>
      <div className="wide-photo-text">
        <h2 id="age-title" className="site-h2">
          Easy at any age.
        </h2>
        <p className="mt-3 text-[1.125rem] text-text-2">Open the link, type your name, join.</p>
        <Link href="/help#practice" className="site-button site-button-lg mt-6">
          Practise joining
        </Link>
      </div>
    </section>
  );
}

function Promise() {
  return (
    <section aria-labelledby="promise-title" className="site-section text-center">
      <h2 id="promise-title" className="site-h2 mx-auto max-w-4xl">
        Free for everyone.{" "}
        <span className="site-soft">
          No time limit, no ads, no data sold. Our staff tools cannot open your calls.
        </span>
      </h2>
      <p className="mt-8 flex flex-wrap justify-center gap-x-8 gap-y-3 text-[1.0625rem]">
        <Link href="/features#fair-use" className="site-link">
          The limits
        </Link>
        <Link href="/security" className="site-link">
          What our staff can see
        </Link>
      </p>
    </section>
  );
}
