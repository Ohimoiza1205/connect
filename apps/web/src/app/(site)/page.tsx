import type { Metadata } from "next";
import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { LogoMark } from "@/components/brand/logo";
import { HeroFilm } from "@/components/landing/hero-film";
import {
  AssignmentPreview,
  DrawPad,
  MagneticLink,
  MeetDemo,
  Reveal,
} from "@/components/landing/interactive";

export const metadata: Metadata = {
  title: { absolute: "Connect: video calls, classes and whiteboards in one place" },
  description:
    "Connect brings video calls, shared whiteboards and classes into one calm app. Free for everyone, with nothing locked and no ads.",
  openGraph: {
    title: "Connect: everyone you need, in one room",
    description:
      "Video calls, shared whiteboards and classes in one calm app. Free for everyone, with nothing locked.",
    type: "website",
  },
};

/** Where the project stands. Update at the end of each phase (docs/ROADMAP.md). */
const progress: { step: string; state: "Built" | "Building now" | "Later" }[] = [
  { step: "Accounts and sign-in", state: "Built" },
  { step: "Meetings and video calls", state: "Built" },
  { step: "Shared whiteboards", state: "Built" },
  { step: "Screen sharing and mark-up", state: "Built" },
  { step: "Classes, materials and class calls", state: "Built" },
  { step: "Assignments, hand-ins and grades", state: "Built" },
  { step: "Messages, notifications and calendar", state: "Built" },
  { step: "Co-hosts, breakout rooms, recording, captions", state: "Built" },
  { step: "Opening to the public", state: "Later" },
];

const promises = [
  {
    line: (
      <>
        Free for <span className="accent-serif">everyone.</span>
      </>
    ),
    body: "Every feature is for everyone. If a paid plan ever exists, it can only add costly extra capacity, never take features away.",
  },
  {
    line: (
      <>
        No ads. <span className="accent-serif">Ever.</span>
      </>
    ),
    body: "We do not sell data and we do not show ads. The money question is answered by keeping costs low, not by watching you.",
  },
  {
    line: (
      <>
        Your rooms stay <span className="accent-serif">yours.</span>
      </>
    ),
    body: "Staff never look at your meetings, messages, boards or classwork. The admin tools only see what the privacy policy lists.",
  },
];

function Chapter({
  id,
  index,
  kicker,
  title,
  lead,
  points,
  demo,
  tone,
  flip = false,
}: {
  id: string;
  index: string;
  kicker: string;
  title: ReactNode;
  lead: string;
  points: string[];
  demo: ReactNode;
  tone: { bg: string; text: string; muted: string; rule: string };
  flip?: boolean;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={tone.bg}
      style={{ scrollMarginTop: "1rem" }}
    >
      <Reveal className="mx-auto grid w-full max-w-6xl items-center gap-12 px-5 py-20 lg:grid-cols-2 lg:gap-16 lg:py-28">
        <div className={flip ? "lg:order-2" : undefined}>
          <p data-reveal className={`flex items-center gap-3 text-sm font-medium ${tone.muted}`}>
            <span className="font-mono tabular-nums">{index}</span>
            <span className={`h-px w-8 ${tone.rule}`} aria-hidden="true" />
            {kicker}
          </p>
          <h2
            id={`${id}-title`}
            data-reveal
            style={{ "--i": 1 } as CSSProperties}
            className={`mt-5 text-4xl leading-[1.02] font-semibold tracking-[-0.03em] sm:text-6xl ${tone.text}`}
          >
            {title}
          </h2>
          <p
            data-reveal
            style={{ "--i": 2 } as CSSProperties}
            className={`mt-6 max-w-md text-lg ${tone.muted}`}
          >
            {lead}
          </p>
          <ul className={`mt-8 max-w-md space-y-3 ${tone.text}`}>
            {points.map((p, i) => (
              <li
                key={p}
                data-reveal
                style={{ "--i": 3 + i } as CSSProperties}
                className={`flex gap-3 border-t pt-3 ${tone.rule.replace("bg-", "border-")}`}
              >
                <span aria-hidden="true" className={`font-mono text-sm ${tone.muted}`}>
                  +
                </span>
                {p}
              </li>
            ))}
          </ul>
        </div>
        <div data-reveal style={{ "--i": 2 } as CSSProperties} className="min-w-0">
          {demo}
        </div>
      </Reveal>
    </section>
  );
}

export default function HomePage() {
  return (
    <>
      {/* Hero: the product is the picture. */}
      <section aria-labelledby="hero-title" className="overflow-hidden">
        <div className="mx-auto w-full max-w-6xl px-5 pt-14 sm:pt-20">
          <p className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-1 text-sm text-text-2">
            <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden="true" />
            In development. Free now, free later.
          </p>
          <h1
            id="hero-title"
            className="mt-6 max-w-5xl text-5xl leading-[0.98] font-semibold tracking-[-0.035em] text-balance sm:text-7xl lg:text-[5.5rem]"
          >
            Everyone you need, <br className="hidden sm:block" />
            in <span className="accent-serif text-accent">one room.</span>
          </h1>
          <div className="mt-8 flex flex-col gap-8 sm:flex-row sm:items-end sm:justify-between">
            <p className="max-w-xl text-lg text-text-2 sm:text-xl">
              Video calls, shared whiteboards and classes in one calm app. Start a call, teach a
              lesson or work something out together, without learning anything new.
            </p>
            <div className="flex shrink-0 flex-wrap items-center gap-3">
              <MagneticLink
                href="/sign-in"
                className="h-12 items-center rounded-md bg-accent px-6 font-semibold text-on-accent hover:bg-accent-hover"
              >
                Start free
              </MagneticLink>
              <Link
                href="#meet"
                className="inline-flex h-12 items-center rounded-md px-4 font-medium text-text-2 hover:text-text"
              >
                See how it works
                <span aria-hidden="true" className="ml-2">
                  ↓
                </span>
              </Link>
            </div>
          </div>
        </div>
        <div className="mx-auto mt-12 w-full max-w-6xl px-5 pb-16 sm:mt-16 sm:pb-24">
          <HeroFilm />
        </div>
      </section>

      <Chapter
        id="meet"
        index="01"
        kicker="Connect Meet"
        title={
          <>
            Start a call in <span className="accent-serif">two clicks.</span>
          </>
        }
        lead="New meeting, send the link, done. People join from the browser they already have, and guests wait in a lobby until you let them in."
        points={[
          "No time limits on any call",
          "Gallery or speaker view, raise hand, chat",
          "Blur or replace your background, on your own device",
        ]}
        demo={<MeetDemo />}
        tone={{
          bg: "bg-[#0e2a6b]",
          text: "text-[#f1f5ff]",
          muted: "text-[#bccbf3]",
          rule: "bg-white/20",
        }}
      />

      <Chapter
        id="whiteboard"
        index="02"
        kicker="Connect Whiteboard"
        title={
          <>
            Explain it <span className="accent-serif">by hand.</span>
          </>
        }
        lead="A shared board inside the call or on its own. Everyone draws at once, everyone's pointer carries their name, and the board saves as you go."
        points={[
          "Pen pressure for styluses and tablets",
          "Mark up PDFs and worksheets",
          "Earlier versions, one click to bring them back",
        ]}
        demo={<DrawPad />}
        tone={{
          bg: "bg-[#f4efe3]",
          text: "text-[#1b1d21]",
          muted: "text-[#5c5545]",
          rule: "bg-[#1b1d21]/15",
        }}
        flip
      />

      <Chapter
        id="classroom"
        index="03"
        kicker="Connect Classroom"
        title={
          <>
            Lessons and homework, <span className="accent-serif">same place.</span>
          </>
        }
        lead="A class with its announcements, materials, assignments and its own call, next to the lessons you teach live. Students hand work in, teachers give feedback and grades."
        points={[
          "Invite a class with a link or a code",
          "Assignments with deadlines, feedback and grades",
          "Start the class call from the class page",
        ]}
        demo={<AssignmentPreview />}
        tone={{
          bg: "bg-[#0f3b2e]",
          text: "text-[#eaf7f0]",
          muted: "text-[#a9d4bf]",
          rule: "bg-white/20",
        }}
      />

      {/* Promises, set big. */}
      <section aria-labelledby="promises-title" className="bg-[#0e1014] text-[#f4f1ea]">
        <div className="mx-auto w-full max-w-6xl px-5 py-24 lg:py-32">
          <h2 id="promises-title" className="text-sm font-medium text-[#a8a399]">
            What we promise
          </h2>
          <Reveal as="ol" className="mt-10 divide-y divide-white/10">
            {promises.map((p, i) => (
              <li
                key={i}
                data-reveal
                style={{ "--i": i } as CSSProperties}
                className="grid gap-4 py-10 first:pt-0 md:grid-cols-[1fr_minmax(0,22rem)] md:items-end md:gap-12"
              >
                <p className="text-5xl leading-[0.95] font-semibold tracking-[-0.04em] sm:text-7xl lg:text-[6.5rem]">
                  {p.line}
                </p>
                <p className="text-[#c9c4b8] md:pb-3">{p.body}</p>
              </li>
            ))}
          </Reveal>
        </div>
      </section>

      {/* Honest status. */}
      <section aria-labelledby="status-title" className="border-b border-border-subtle">
        <Reveal className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-20 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div>
            <h2
              id="status-title"
              data-reveal
              className="text-4xl leading-[1.02] font-semibold tracking-[-0.03em] sm:text-5xl"
            >
              Where things <span className="accent-serif">stand.</span>
            </h2>
            <p
              data-reveal
              style={{ "--i": 1 } as CSSProperties}
              className="mt-5 max-w-md text-text-2"
            >
              Built and tested, not open to the public yet. When something is ready it shows up here
              first, and the{" "}
              <Link href="/status" className="text-accent underline">
                status page
              </Link>{" "}
              shows what is running right now.
            </p>
          </div>
          <ol className="divide-y divide-border-subtle border-y border-border-subtle">
            {progress.map((p, i) => (
              <li
                key={p.step}
                data-reveal
                style={{ "--i": i } as CSSProperties}
                className="flex items-center justify-between gap-4 py-4"
              >
                <span className="flex items-center gap-4">
                  <span className="font-mono text-sm text-muted tabular-nums">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="font-medium">{p.step}</span>
                </span>
                <span
                  className={
                    p.state === "Built"
                      ? "rounded bg-success-subtle px-2 py-0.5 text-sm text-success"
                      : p.state === "Building now"
                        ? "rounded bg-accent-subtle px-2 py-0.5 text-sm text-accent"
                        : "rounded bg-surface px-2 py-0.5 text-sm text-muted"
                  }
                >
                  {p.state}
                </span>
              </li>
            ))}
          </ol>
        </Reveal>
      </section>

      {/* Last word. */}
      <section aria-labelledby="cta-title">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-start gap-10 px-5 py-24 sm:py-32">
          <LogoMark className="h-12 w-12" />
          <h2
            id="cta-title"
            className="max-w-5xl text-5xl leading-[0.98] font-semibold tracking-[-0.035em] text-balance sm:text-7xl"
          >
            Your first room is <span className="accent-serif text-accent">one click away.</span>
          </h2>
          <div className="flex flex-wrap items-center gap-3">
            <MagneticLink
              href="/sign-in"
              className="h-14 items-center rounded-md bg-accent px-8 text-lg font-semibold text-on-accent hover:bg-accent-hover"
            >
              Start free
            </MagneticLink>
            <Link
              href="/features"
              className="inline-flex h-14 items-center rounded-md border border-border-strong px-6 font-medium hover:bg-surface"
            >
              Everything Connect does
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
