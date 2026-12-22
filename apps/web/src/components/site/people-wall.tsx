"use client";

import { clipPoster, clips } from "./media";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";
import { useSitePaused } from "@/lib/site-motion";
import { MotionToggle } from "./motion-toggle";

const ROWS = [
  [clips.host, clips.lena, clips.teacher, clips.sam, clips.family, clips.ana, clips.leo],
  [clips.family, clips.leo, clips.ana, clips.host, clips.teacher, clips.lena, clips.sam],
];

/**
 * Two slowly drifting rows of call tiles with real people (D-042), behind the closing call to
 * action, like the wall of titles on Netflix's front page. Purely decorative: hidden from
 * assistive technology, paused on hover, with the Pause button (WCAG 2.2.2) or with reduced
 * motion.
 */
export function PeopleWall() {
  const reduced = usePrefersReducedMotion();
  const paused = useSitePaused();
  return (
    <div className="marquee-pause relative" data-paused={paused || reduced}>
      <div aria-hidden="true" className="space-y-3 overflow-hidden py-1 sm:space-y-4">
        {ROWS.map((row, r) => (
          <div key={r} className="marquee flex w-max gap-3 sm:gap-4" data-reverse={r === 1}>
            {[...row, ...row].map((c, i) => (
              // eslint-disable-next-line @next/next/no-img-element -- decorative stills we serve ourselves
              <img
                key={`${c.id}-${i}`}
                src={clipPoster(c)}
                alt=""
                loading="lazy"
                className="aspect-video w-48 rounded-lg object-cover sm:w-64"
              />
            ))}
          </div>
        ))}
      </div>
      <MotionToggle className="absolute right-4 -bottom-11" />
    </div>
  );
}
