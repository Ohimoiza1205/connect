import type { Metadata } from "next";
import Link from "next/link";
import { TwoSidesOfTheDoor } from "@/components/site/door";
import { Keepsake } from "@/components/site/lesson/keepsake";
import { Lesson } from "@/components/site/lesson/lesson";
import { LessonProvider } from "@/components/site/lesson/state";

export const metadata: Metadata = {
  title: { absolute: "Connect: video calls, whiteboards and classes in one place" },
  description:
    "Video calls with a shared whiteboard and a classroom built in. Free for everyone, right in your browser.",
};

/*
 * Home page (D-044). One drawing runs through all of it: the visitor shades a circle in a sample
 * call, and the same circle is then saved, handed in, commented on and, at the end, theirs to
 * keep. In between: both sides of the lobby, and the terms in plain, large words.
 */
export default function HomePage() {
  return (
    <LessonProvider>
      <Lesson />
      <section aria-labelledby="door-title" className="site-section">
        <div className="mb-12 max-w-2xl">
          <h2 id="door-title" className="site-h2">
            Easy to join. Hard to wander into.
          </h2>
          <p className="mt-4 text-[1.0625rem] leading-relaxed text-text-2 sm:text-[1.1875rem]">
            Guests need one link. Strangers with the link wait outside until you say so. Play both
            sides.
          </p>
        </div>
        <TwoSidesOfTheDoor />
        <p className="mt-8 max-w-2xl text-[1.0625rem] text-text-2">
          Also in every call: screen sharing you can draw on, captions, breakout rooms and
          background blur.{" "}
          <Link href="/features" className="site-link">
            See all features
          </Link>
        </p>
      </section>
      <SmallPrint />
      <section aria-labelledby="closing-title" className="site-section site-section-last">
        <Keepsake />
      </section>
    </LessonProvider>
  );
}

const print: { term: string; detail: string; link?: { href: string; label: string } }[] = [
  {
    term: "It is free.",
    detail: "Every feature, for everyone. There is no plan that unlocks more.",
  },
  { term: "No ads.", detail: "What you say, draw and share is not sold either." },
  { term: "No time limit.", detail: "A call ends when you end it." },
  { term: "Nothing to install.", detail: "It opens in the browser on a laptop, tablet or phone." },
  {
    term: "Our staff cannot look in.",
    detail:
      "The staff console has no way to open your calls, messages, boards or files. If you report something, we see what you include.",
    link: { href: "/security", label: "How we protect your data" },
  },
  {
    term: "Ages 12 and over.",
    detail: "At 12, a parent or guardian approves the account first.",
  },
  {
    term: "Not open yet.",
    detail: "Connect is built and being tested. It opens to the public later.",
    link: { href: "/about", label: "Where we are" },
  },
];

function SmallPrint() {
  return (
    <section aria-labelledby="print-title" className="site-section">
      <h2 id="print-title" className="mb-8 text-[1.0625rem] font-medium text-text-2">
        The small print, in large print
      </h2>
      <dl>
        {print.map((row) => (
          <div key={row.term} className="print-row">
            <dt>{row.term}</dt>
            <dd>
              {row.detail}{" "}
              {row.link ? (
                <Link href={row.link.href} className="site-link whitespace-nowrap">
                  {row.link.label}
                </Link>
              ) : null}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
