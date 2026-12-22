"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export type StoryStep = {
  id: string;
  eyebrow: string;
  title: string;
  text: string;
  picture: ReactNode;
};

/*
 * Scroll story (D-042), the pattern Vercel and Stripe use: short steps on the left, one sticky
 * picture on the right that changes as each step reaches the middle of the screen. On phones
 * every step simply shows its own picture under its text.
 */
export function Story({ steps }: { steps: StoryStep[] }) {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.step));
        }
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    for (const el of refs.current) if (el) io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
      <ol className="lg:col-span-5">
        {steps.map((s, i) => (
          <li
            key={s.id}
            id={s.id}
            data-step={i}
            ref={(el) => {
              refs.current[i] = el;
            }}
            className="scroll-mt-24 py-10 lg:flex lg:min-h-[70vh] lg:flex-col lg:justify-center lg:py-0"
          >
            <div
              className={cn(
                "border-l-2 pl-6 transition-colors duration-500",
                active === i ? "border-accent" : "border-border-subtle",
              )}
            >
              <p className="text-sm font-medium text-accent">{s.eyebrow}</p>
              <h3
                className={cn(
                  "mt-2 text-2xl font-semibold tracking-[-0.02em] transition-colors duration-500 sm:text-3xl",
                  active === i ? "text-text" : "lg:text-text-2",
                )}
              >
                {s.title}
              </h3>
              <p className="mt-3 text-lg text-text-2">{s.text}</p>
            </div>
            <div className="mt-8 lg:hidden">{s.picture}</div>
          </li>
        ))}
      </ol>
      <div className="hidden lg:col-span-7 lg:block">
        <div className="sticky top-[calc(50vh-17rem)]">
          <div className="relative aspect-[1200/760]">
            {steps.map((s, i) => (
              <div
                key={s.id}
                aria-hidden={active !== i}
                data-active={active === i}
                className={cn(
                  "story-panel absolute inset-0 transition-[opacity,transform] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]",
                  active === i
                    ? "translate-y-0 scale-100 opacity-100"
                    : "pointer-events-none translate-y-6 scale-[0.98] opacity-0",
                )}
              >
                {s.picture}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
