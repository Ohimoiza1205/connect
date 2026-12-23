import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { CallIcon } from "@/components/call/icons";
import { JoinForm } from "@/components/site/join-form";
import { Demos } from "@/components/site/demos";
import { LiveCall } from "@/components/site/live-call";
import { photos } from "@/components/site/media";
import { PeopleWall } from "@/components/site/people-wall";
import { Reveal } from "@/components/site/reveal";
import { BoardShot, ClassShot, PrejoinShot } from "@/components/site/shots";
import { Story, type StoryStep } from "@/components/site/story";
import { cn } from "@/lib/cn";

export const metadata: Metadata = {
  title: { absolute: "Connect: meetings, whiteboards and classes in one place" },
  description:
    "Video meetings with a shared whiteboard and a classroom built in. Free for everyone, right in your browser.",
  openGraph: {
    title: "Connect",
    description: "Meetings, whiteboards and classes in one place.",
    type: "website",
  },
};

/* Home page (D-041, D-042): a live sample call with real people at the top, a scroll story
   through the three products, small demos you can try, and very little text. */

export default function HomePage() {
  return (
    <>
      <Hero />
      <HowItWorks />
      <TryIt />
      <Audiences />
      <Privacy />
      <ClosingCall />
    </>
  );
}

function Container({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mx-auto w-full max-w-7xl px-5 lg:px-8", className)}>{children}</div>;
}

function Hero() {
  return (
    <section aria-labelledby="hero-title" className="overflow-hidden pt-12 sm:pt-20">
      <Container className="text-center">
        <h1
          id="hero-title"
          className="connect-step mx-auto max-w-4xl text-[2.25rem] leading-[1.08] font-semibold tracking-[-0.035em] text-balance sm:text-6xl lg:text-[4.25rem]"
        >
          Meetings, whiteboards and classes in one place.
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg text-text-2 text-pretty sm:text-xl">
          Video calls with a shared whiteboard and a classroom built in. Free for everyone, right in
          your browser.
        </p>
        <div className="mx-auto mt-9 flex max-w-xl flex-col items-stretch gap-3 sm:flex-row sm:items-start">
          <Link
            href="/sign-up"
            className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-lg bg-accent px-6 font-medium text-on-accent transition-transform hover:bg-accent-hover active:scale-[0.98]"
          >
            <CallIcon name="cam" size={20} />
            Start a meeting
          </Link>
          <JoinForm className="text-left" />
        </div>
      </Container>
      <Container className="mt-12 sm:mt-16">
        <div className="relative isolate mx-auto max-w-6xl">
          <div
            aria-hidden="true"
            className="absolute inset-x-10 -bottom-10 top-16 -z-10 rounded-[2rem] bg-accent-subtle sm:inset-x-0"
          />
          <LiveCall />
        </div>
        <p className="mx-auto mt-16 max-w-xl text-center text-sm text-text-3">
          A sample meeting. Select someone to pin them, the way speaker view works.
        </p>
      </Container>
      <div className="h-12 sm:h-16" />
    </section>
  );
}

function SectionTitle({
  id,
  eyebrow,
  title,
  lead,
}: {
  id: string;
  eyebrow: string;
  title: string;
  lead?: string;
}) {
  return (
    <div className="max-w-2xl">
      <p className="text-sm font-medium text-accent">{eyebrow}</p>
      <h2
        id={id}
        className="mt-3 text-3xl font-semibold tracking-[-0.025em] text-balance sm:text-5xl"
      >
        {title}
      </h2>
      {lead ? <p className="mt-4 text-lg text-text-2 text-pretty">{lead}</p> : null}
    </div>
  );
}

const steps: StoryStep[] = [
  {
    id: "meet",
    eyebrow: "Meetings",
    title: "Start in one click. Join from a link.",
    text: "No downloads and no time limits. Check your camera, then walk in. Guests wait in the lobby until you let them in.",
    picture: <PrejoinShot />,
  },
  {
    id: "whiteboard",
    eyebrow: "Whiteboard",
    title: "Explain it on the same page.",
    text: "Draw together in a meeting or on your own, with pen pressure for a stylus. Boards save as you go.",
    picture: <BoardShot />,
  },
  {
    id: "classroom",
    eyebrow: "Classroom",
    title: "Teach, set work and grade in one place.",
    text: "Every class gets its own call, materials and assignments, with hand-ins, feedback and grades.",
    picture: <ClassShot />,
  },
];

function HowItWorks() {
  return (
    <section aria-labelledby="how-title" className="bg-surface py-20 sm:py-28">
      <Container>
        <Reveal>
          <SectionTitle
            id="how-title"
            eyebrow="One app"
            title="From hello to homework."
            lead="Meet, draw and teach without switching apps."
          />
        </Reveal>
        <div className="mt-4 lg:mt-0">
          <Story steps={steps} />
        </div>
        <Link
          href="/features"
          className="mt-6 inline-flex items-center gap-1.5 font-medium text-accent hover:underline"
        >
          See all features
          <span aria-hidden="true">→</span>
        </Link>
      </Container>
    </section>
  );
}

function TryIt() {
  return (
    <section aria-labelledby="try-title" className="bg-white py-20 sm:py-28">
      <Container>
        <Reveal>
          <SectionTitle
            id="try-title"
            eyebrow="Try it here"
            title="Everything a good meeting needs."
            lead="These work. Press the buttons."
          />
        </Reveal>
        <Reveal className="mt-12">
          <Demos />
        </Reveal>
      </Container>
    </section>
  );
}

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

const audiences = [
  {
    title: "Teams",
    text: "Stand-ups, reviews and all-hands, with a board ready when words are not enough.",
    photo: photos.work,
  },
  {
    title: "Schools",
    text: "Live lessons, homework and grades, without five different apps.",
    photo: photos.learning,
  },
  {
    title: "Families",
    text: "Large buttons, clear words and one link to join. Easy at any age.",
    photo: photos.family,
  },
];

function Audiences() {
  return (
    <section aria-labelledby="audiences-title" className="bg-surface py-20 sm:py-28">
      <Container>
        <Reveal>
          <SectionTitle
            id="audiences-title"
            eyebrow="For everyone"
            title="Built for work, school and home."
          />
        </Reveal>
        <Reveal className="mt-12">
          <ul className="grid gap-8 sm:grid-cols-3 sm:gap-6">
            {audiences.map((a) => (
              <li key={a.title} className="group">
                <div className="overflow-hidden rounded-xl bg-border-subtle">
                  {/* eslint-disable-next-line @next/next/no-img-element -- photos we serve ourselves, already sized */}
                  <img
                    src={a.photo.src}
                    alt={a.photo.alt}
                    loading="lazy"
                    width={1200}
                    height={675}
                    className="aspect-[4/3] w-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]"
                  />
                </div>
                <h3 className="mt-5 text-lg font-semibold">{a.title}</h3>
                <p className="mt-1.5 text-text-2">{a.text}</p>
              </li>
            ))}
          </ul>
        </Reveal>
      </Container>
    </section>
  );
}

function Privacy() {
  const points = [
    "No ads, ever",
    "Your content is never sold",
    "Staff tools cannot open your meetings, boards or classwork",
  ];
  return (
    <section aria-labelledby="privacy-title" className="bg-white py-20 sm:py-28">
      <Container className="grid gap-10 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-6">
          <p className="text-sm font-medium text-accent">Privacy</p>
          <h2
            id="privacy-title"
            className="mt-3 text-3xl font-semibold tracking-[-0.025em] text-balance sm:text-4xl"
          >
            Private by design.
          </h2>
          <p className="mt-4 max-w-lg text-lg text-text-2">
            Connect is free and carries no advertising. What you say and share stays yours.
          </p>
          <Link
            href="/security"
            className="mt-8 inline-flex items-center gap-1.5 font-medium text-accent hover:underline"
          >
            How we protect your data
            <span aria-hidden="true">→</span>
          </Link>
        </div>
        <ul className="divide-y divide-border-subtle self-center border-y border-border-subtle lg:col-span-6">
          {points.map((p) => (
            <li key={p} className="flex gap-3 py-5 text-lg">
              <Check />
              {p}
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

function ClosingCall() {
  return (
    <section aria-labelledby="closing-title" className="overflow-hidden bg-white pb-28 sm:pb-36">
      <PeopleWall />
      <Container className="relative -mt-24 sm:-mt-32">
        <Reveal className="mx-auto max-w-2xl rounded-2xl bg-white px-6 py-12 text-center shadow-[0_1px_2px_rgba(16,24,40,0.06),0_30px_80px_-24px_rgba(16,24,40,0.35)] ring-1 ring-black/[0.06] sm:px-12 sm:py-14">
          <h2
            id="closing-title"
            className="text-3xl font-semibold tracking-[-0.025em] text-balance sm:text-5xl"
          >
            Start your first meeting.
          </h2>
          <p className="mt-4 text-lg text-text-2">Free for everyone. No time limits.</p>
          <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href="/sign-up"
              className="inline-flex h-12 items-center justify-center rounded-lg bg-accent px-6 font-medium text-on-accent hover:bg-accent-hover"
            >
              Start free
            </Link>
            <Link
              href="/contact"
              className="inline-flex h-12 items-center justify-center rounded-lg px-6 font-medium text-text ring-1 ring-border hover:bg-surface"
            >
              Contact us
            </Link>
          </div>
        </Reveal>
      </Container>
    </section>
  );
}
