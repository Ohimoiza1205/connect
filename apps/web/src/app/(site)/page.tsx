import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { CallIcon, type IconName } from "@/components/call/icons";
import { JoinForm } from "@/components/site/join-form";
import { BoardShot, ClassShot, MeetingShot, PrejoinShot } from "@/components/site/shots";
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

/* Home page (D-041): one message per section, real product pictures, very little text. */

export default function HomePage() {
  return (
    <>
      <Hero />
      <FeatureRow
        id="meet"
        tone="surface"
        eyebrow="Meetings"
        title="Start in one click. Join from a link."
        lead="No downloads and no time limits. Guests wait in the lobby until you let them in."
        points={[
          "Gallery and speaker view",
          "Screen sharing with sound",
          "Breakout rooms and co-hosts",
        ]}
        href="/features#meet"
        picture={<PrejoinShot />}
      />
      <FeatureRow
        id="whiteboard"
        flip
        eyebrow="Whiteboard"
        title="Explain it on the same page."
        lead="Draw together in a meeting or on your own. Boards save as you go."
        points={[
          "Pen pressure for stylus and tablet",
          "Import a PDF and mark it up",
          "Export as PNG or SVG",
        ]}
        href="/features#whiteboard"
        picture={<BoardShot />}
      />
      <FeatureRow
        id="classroom"
        tone="surface"
        eyebrow="Classroom"
        title="Teach, set work and grade in one place."
        lead="Every class gets its own call, materials and assignments."
        points={[
          "Invite with a link or class code",
          "Hand-ins, feedback and grades",
          "Export grades to a spreadsheet",
        ]}
        href="/features#classroom"
        picture={<ClassShot />}
      />
      <Essentials />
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
    <section aria-labelledby="hero-title" className="overflow-hidden pt-12 sm:pt-24">
      <Container className="text-center">
        <h1
          id="hero-title"
          className="mx-auto max-w-4xl text-[2.25rem] leading-[1.08] font-semibold tracking-[-0.035em] text-balance sm:text-6xl lg:text-[4.25rem]"
        >
          Meetings, whiteboards and classes in one place.
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg text-text-2 text-pretty sm:text-xl">
          Video calls with a shared whiteboard and a classroom built in. Free for everyone, right in
          your browser.
        </p>
        <div className="mx-auto mt-9 flex max-w-xl flex-col items-stretch gap-3 sm:flex-row sm:items-start">
          <Link
            href="/sign-in"
            className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-lg bg-accent px-6 font-medium text-on-accent hover:bg-accent-hover"
          >
            <CallIcon name="cam" size={20} />
            Start a meeting
          </Link>
          <JoinForm className="text-left" />
        </div>
      </Container>
      <Container className="mt-10 sm:mt-14">
        <div className="relative isolate mx-auto max-w-6xl">
          <div
            aria-hidden="true"
            className="absolute inset-x-10 -bottom-10 top-16 -z-10 rounded-[2rem] bg-accent-subtle sm:inset-x-0"
          />
          <MeetingShot />
        </div>
      </Container>
      <div className="h-20 sm:h-28" />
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

function FeatureRow({
  id,
  eyebrow,
  title,
  lead,
  points,
  href,
  picture,
  flip,
  tone = "white",
}: {
  id: string;
  eyebrow: string;
  title: string;
  lead: string;
  points: string[];
  href: string;
  picture: ReactNode;
  flip?: boolean;
  tone?: "white" | "surface";
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={cn("scroll-mt-16 py-20 sm:py-28", tone === "surface" ? "bg-surface" : "bg-white")}
    >
      <Container className="grid items-center gap-12 lg:grid-cols-12 lg:gap-16">
        <div className={cn("lg:col-span-5", flip && "lg:order-2")}>
          <p className="text-sm font-medium text-accent">{eyebrow}</p>
          <h2
            id={`${id}-title`}
            className="mt-3 text-3xl font-semibold tracking-[-0.025em] text-balance sm:text-4xl"
          >
            {title}
          </h2>
          <p className="mt-4 text-lg text-text-2 text-pretty">{lead}</p>
          <ul className="mt-7 space-y-3">
            {points.map((p) => (
              <li key={p} className="flex gap-3 text-text">
                <Check />
                {p}
              </li>
            ))}
          </ul>
          <Link
            href={href}
            className="mt-8 inline-flex items-center gap-1.5 font-medium text-accent hover:underline"
          >
            Learn more about {eyebrow.toLowerCase()}
            <span aria-hidden="true">→</span>
          </Link>
        </div>
        <div className={cn("lg:col-span-7", flip && "lg:order-1")}>{picture}</div>
      </Container>
    </section>
  );
}

const essentials: { icon: IconName; title: string; text: string }[] = [
  { icon: "people", title: "Lobby", text: "You decide who comes in." },
  { icon: "cc", title: "Live captions", text: "Made on your device, never uploaded." },
  { icon: "rec", title: "Recording", text: "Everyone can see when it is on." },
  { icon: "mic", title: "Noise suppression", text: "Keyboard and street noise filtered out." },
  { icon: "effects", title: "Backgrounds", text: "Blur or replace, processed on your device." },
  { icon: "rooms", title: "Breakout rooms", text: "Split into groups and bring everyone back." },
];

function Essentials() {
  return (
    <section aria-labelledby="essentials-title" className="bg-white py-20 sm:py-28">
      <Container>
        <h2
          id="essentials-title"
          className="max-w-2xl text-3xl font-semibold tracking-[-0.025em] text-balance sm:text-4xl"
        >
          Everything a good meeting needs.
        </h2>
        <ul className="mt-12 grid grid-cols-2 overflow-hidden rounded-xl border border-border-subtle lg:grid-cols-3">
          {essentials.map((e) => (
            <li
              key={e.title}
              className="-mt-px -ml-px border-t border-l border-border-subtle p-5 sm:p-8"
            >
              <span className="grid size-10 place-items-center rounded-lg bg-accent-subtle text-accent">
                <CallIcon name={e.icon} size={20} />
              </span>
              <h3 className="mt-5 font-semibold">{e.title}</h3>
              <p className="mt-1 text-text-2">{e.text}</p>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

const audiences = [
  {
    title: "Teams",
    text: "Stand-ups, reviews and all-hands, with a board ready when words are not enough.",
  },
  { title: "Schools", text: "Live lessons, homework and grades, without five different apps." },
  { title: "Families", text: "Large buttons, clear words and one link to join. Easy at any age." },
];

function Audiences() {
  return (
    <section aria-labelledby="audiences-title" className="bg-surface py-20 sm:py-28">
      <Container>
        <h2
          id="audiences-title"
          className="max-w-2xl text-3xl font-semibold tracking-[-0.025em] text-balance sm:text-4xl"
        >
          Built for work, school and home.
        </h2>
        <ul className="mt-12 grid gap-10 sm:grid-cols-3 sm:gap-8">
          {audiences.map((a) => (
            <li key={a.title} className="border-t-2 border-text pt-5">
              <h3 className="text-lg font-semibold">{a.title}</h3>
              <p className="mt-2 text-text-2">{a.text}</p>
            </li>
          ))}
        </ul>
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
    <section aria-labelledby="closing-title" className="bg-white pb-24 sm:pb-32">
      <Container>
        <div className="rounded-2xl bg-accent px-6 py-16 text-center text-white sm:px-12 sm:py-20">
          <h2
            id="closing-title"
            className="text-3xl font-semibold tracking-[-0.025em] text-balance sm:text-5xl"
          >
            Start your first meeting.
          </h2>
          <p className="mt-4 text-lg text-white/85">Free for everyone. No time limits.</p>
          <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href="/sign-in"
              className="inline-flex h-12 items-center justify-center rounded-lg bg-white px-6 font-medium text-accent hover:bg-white/90"
            >
              Start free
            </Link>
            <Link
              href="/contact"
              className="inline-flex h-12 items-center justify-center rounded-lg px-6 font-medium text-white ring-1 ring-white/50 hover:bg-white/10"
            >
              Contact us
            </Link>
          </div>
        </div>
      </Container>
    </section>
  );
}
