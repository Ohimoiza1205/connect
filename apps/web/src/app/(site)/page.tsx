import Image from "next/image";
import Link from "next/link";
import { Badge, Section } from "@/components/site/page";
import { buttonVariants } from "@/components/ui/button";
import { productAreas } from "@/content/features";
import homeMockup from "@/assets/mockups/meeting-whiteboard.webp";

const principles = [
  {
    title: "Free, with nothing locked",
    body: "Every feature is meant for everyone. If a paid plan ever exists, it can only add costly extra capacity, never take features away.",
  },
  {
    title: "Private by default",
    body: "No ads, no selling data, and staff never look at your meetings, messages, boards or classwork.",
  },
  {
    title: "Simple on the surface",
    body: "Two clicks to a call. The hard parts stay in the infrastructure, not in your way.",
  },
];

/** Where the project stands. Update at the end of each phase (docs/ROADMAP.md). */
const progress: { step: string; state: "Done" | "Now" | "Next" | "Later" }[] = [
  { step: "Plan, brand and design", state: "Done" },
  { step: "Engineering foundations", state: "Done" },
  { step: "This website", state: "Done" },
  { step: "Accounts and sign-in", state: "Now" },
  { step: "Meetings, whiteboards, classes", state: "Later" },
];

const stateTone = { Done: "success", Now: "accent", Next: "neutral", Later: "neutral" } as const;

export default function HomePage() {
  return (
    <>
      <div className="border-b border-border-subtle bg-surface">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-10 px-5 py-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:py-20">
          <div>
            <Badge tone="accent">In development</Badge>
            <h1 className="mt-4 text-4xl font-semibold tracking-tight sm:text-5xl sm:leading-[1.05]">
              Meet, teach and learn in one place.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-text-2">
              Connect brings video calls, classes, assignments and shared whiteboards together in
              one simple app, free for everyone.
            </p>
            <p className="mt-3 text-muted">
              It is being built now. Accounts work today; meetings, classes and whiteboards come
              next.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/sign-in" className={buttonVariants({ size: "lg" })}>
                Get started
              </Link>
              <Link
                href="/features"
                className={buttonVariants({ variant: "secondary", size: "lg" })}
              >
                See what is planned
              </Link>
            </div>
          </div>
          <figure className="min-w-0">
            <Image
              src={homeMockup}
              alt="Design mockup of a Connect meeting: a teacher draws on a shared whiteboard while participant videos sit beside it."
              priority
              sizes="(min-width: 1024px) 680px, 100vw"
              className="h-auto w-full rounded-lg border border-border shadow-sm"
            />
            <figcaption className="mt-2 text-sm text-muted">
              Design mockup with sample people. Not a working product yet.
            </figcaption>
          </figure>
        </div>
      </div>

      <Section title="One app instead of four">
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {productAreas.map((area) => (
            <li key={area.id} className="border-t-2 border-accent pt-4">
              <h3 className="font-semibold">{area.name}</h3>
              <p className="mt-2 text-text-2">{area.summary}</p>
              <Link
                href={`/features#${area.id}`}
                className="mt-3 inline-block text-sm text-accent underline"
              >
                Details
              </Link>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="What we promise" className="border-t border-border-subtle">
        <ul className="grid gap-8 md:grid-cols-3">
          {principles.map((p) => (
            <li key={p.title}>
              <h3 className="font-semibold">{p.title}</h3>
              <p className="mt-2 text-text-2">{p.body}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Where things stand" className="border-t border-border-subtle">
        <ol className="grid gap-3 sm:grid-cols-5">
          {progress.map((p) => (
            <li
              key={p.step}
              className="flex flex-col items-start gap-2 rounded-md border border-border-subtle p-3"
            >
              <Badge tone={stateTone[p.state]}>{p.state}</Badge>
              <span className="text-sm">{p.step}</span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-sm text-muted">
          Live status of what is running:{" "}
          <Link href="/status" className="text-accent underline">
            System status
          </Link>
          .
        </p>
      </Section>
    </>
  );
}
