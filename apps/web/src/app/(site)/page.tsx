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
            Guests need one link. Anyone else with the link waits outside until you say so, unless
            you turn that off. Play both sides.
          </p>
        </div>
        <TwoSidesOfTheDoor />
        <p className="mt-8 text-[1.0625rem]">
          First call?{" "}
          <Link href="/help#practice" className="site-link">
            Practise joining one
          </Link>
          . Someone else&rsquo;s?{" "}
          <Link href="/practice" className="site-link">
            Make them a practice call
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
    term: "All of it is free.",
    detail: "Every feature, for everyone. There is no plan that unlocks more.",
    link: { href: "/features#fair-use", label: "The limits" },
  },
  {
    term: "No ads, no selling data.",
    detail: "We do not train AI on what you say or share, either.",
  },
  {
    term: "No time limit.",
    detail: "A call ends when you end it. Tested with 10 people on video so far.",
  },
  {
    term: "Our staff tools cannot open your calls.",
    detail: "Nor your messages, boards or files. If you report something, we see what you include.",
    link: { href: "/security", label: "How we protect your data" },
  },
  {
    term: "Accounts from age 12.",
    detail: "At 12, a parent or guardian approves it first. Guests need no account.",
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
                <Link href={row.link.href} className="site-link sm:whitespace-nowrap">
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
