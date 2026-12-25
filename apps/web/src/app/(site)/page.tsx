import type { Metadata } from "next";
import Link from "next/link";
import { Film } from "@/components/site/film";
import { Footage } from "@/components/site/footage";
import { JoinForm } from "@/components/site/join-form";
import { Keepsake } from "@/components/site/lesson/keepsake";
import { Lesson } from "@/components/site/lesson/lesson";
import { LessonProvider } from "@/components/site/lesson/state";
import { photos } from "@/components/site/media";
import { StartBand } from "@/components/site/start-band";
import { Arrow, Tour } from "@/components/site/tour";
import { productBySlug } from "@/content/products";

export const metadata: Metadata = {
  title: { absolute: "Connect: meetings, whiteboards and classes in one place" },
  description:
    "Video calls with a shared whiteboard and a classroom built in. Free for everyone, right in your browser.",
};

/*
 * Home page (D-097): one line and two ways in, the film, the products in recordings of the running
 * app, a call to try, one photo, four facts, a board to draw on, and the way in again.
 */
export default function HomePage() {
  return (
    <LessonProvider>
      <section aria-labelledby="hero-title" className="hero">
        <h1 id="hero-title" className="site-h1 site-h1-home">
          Meetings, whiteboards and classes in one place
        </h1>
        <p className="hero-line">Free for everyone. Runs in your browser.</p>
        <div className="hero-ways">
          <Link href="/sign-up?for=meeting" className="site-button site-button-lg shrink-0">
            Start a meeting
          </Link>
          <JoinForm bare className="text-left" />
        </div>
      </section>
      <FilmSection />
      <Tour />
      <Tools />
      <section aria-labelledby="try-title" className="try-band">
        <div className="mx-auto max-w-[76rem]">
          <h2 id="try-title" className="site-h2 text-center">
            Try it here
          </h2>
          <Lesson />
        </div>
      </section>
      <Guests />
      <Facts />
      <section aria-labelledby="closing-title" className="site-section site-section-last">
        <Keepsake />
      </section>
      <StartBand />
    </LessonProvider>
  );
}

/** The film follows the way in, with nothing around it (D-094). */
function FilmSection() {
  return (
    <section aria-label="Connect in one minute" className="film-section">
      <Film describedBy="film-words" />
      <p id="film-words" className="sr-only">
        A pencil draws the Connect logo. Six people meet in a video call and open a whiteboard,
        where all of them draw one solar system at the same time. Rough shapes turn into a neat
        house. A typed formula and a graph land on the board. A list becomes a mind map. Everyone
        adds a note and votes on it. Sixteen templates pass by, then presenting, recording,
        downloading, and the same board on a phone. &ldquo;Other apps charge for this. Here,
        it&rsquo;s free. For everyone.&rdquo;
      </p>
    </section>
  );
}

/** What the whiteboard does, each in a few seconds of the real thing. */
function Tools() {
  const board = productBySlug("whiteboard");
  return (
    <section aria-labelledby="tools-title" className="site-section">
      <div className="section-head">
        <h2 id="tools-title" className="site-h2">
          Whiteboard tools
        </h2>
        <Link href="/products/whiteboard" className="site-more">
          All whiteboard features
          <Arrow />
        </Link>
      </div>
      <ul className="shows shows-3">
        {board?.shows.slice(0, 6).map((s) => (
          <li key={s.shot}>
            <Footage
              shot={s.shot}
              sizes="(min-width: 64rem) 30vw, (min-width: 40rem) 50vw, 100vw"
            />
            <h3>{s.name}</h3>
            <p>{s.text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Guests() {
  return (
    <section aria-labelledby="guests-title" className="wide-photo">
      <picture>
        <source media="(max-width: 40rem)" srcSet={photos.hello.small} />
        <img
          src={photos.hello.src}
          alt={photos.hello.alt}
          width={2400}
          height={1600}
          loading="lazy"
        />
      </picture>
      <div className="wide-photo-text">
        <h2 id="guests-title" className="site-h2-stop">
          Guests join from a link
        </h2>
        <p className="mt-2 text-[1.125rem] text-text-2">No account and no download.</p>
        <Link href="/practice" className="site-more mt-5">
          Practice call
          <Arrow />
        </Link>
      </div>
    </section>
  );
}

const facts = [
  {
    name: "Free",
    text: "Every feature, for everyone.",
    href: "/features#fair-use",
    more: "Limits",
  },
  { name: "No time limit", text: "Calls end when you end them." },
  { name: "No ads", text: "Your data is not sold." },
  {
    name: "Private",
    text: "Our staff tools cannot open your calls.",
    href: "/security",
    more: "Security",
  },
];

function Facts() {
  return (
    <section aria-labelledby="facts-title" className="site-section">
      <h2 id="facts-title" className="sr-only">
        What it costs, and what it does not do
      </h2>
      <dl className="facts">
        {facts.map((f) => (
          <div key={f.name}>
            <dt>{f.name}</dt>
            <dd>
              {f.text}
              {f.href ? (
                <Link href={f.href} className="site-more">
                  {f.more}
                  <Arrow />
                </Link>
              ) : null}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
