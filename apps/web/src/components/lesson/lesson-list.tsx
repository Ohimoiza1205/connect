import Link from "next/link";
import { AppIcon } from "@/components/app/icons";
import { clock } from "@/lib/relative-time";
import { clockText } from "@/lib/replay/playback";
import { describeDay } from "@/server/meetings/format";
import type { LessonRow } from "@/server/replay/service";

const STATE = { live: "Going on now", making: "Getting ready", failed: "Could not be saved" };

/** Lessons to go through again, newest first. */
export function LessonList({ lessons, timeZone }: { lessons: LessonRow[]; timeZone: string }) {
  return (
    <ul className="divide-y divide-border-subtle">
      {lessons.map((l) => {
        const at = new Date(l.startedAt);
        const day = describeDay(at, timeZone);
        return (
          <li key={l.id}>
            <Link
              href={`/lessons/${l.id}`}
              className="-mx-2 flex min-h-16 items-center gap-4 rounded-md px-2 py-2.5 hover:bg-surface"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-accent-subtle text-accent">
                <AppIcon name="play" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium wrap-anywhere">
                  {l.title}, {day}
                </span>
                <span className="block text-sm text-text-2">
                  {l.state === "ready"
                    ? `${clock(at, timeZone)}, ${clockText(l.durationMs)}`
                    : STATE[l.state]}
                  {`, ${l.by}`}
                  {l.shared ? "" : ". Not shared"}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
