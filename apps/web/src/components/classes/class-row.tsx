import Link from "next/link";
import { ClassTile } from "@/components/app/avatar";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { deepFor } from "@/lib/person-colour";
import { clock, dayWord } from "@/lib/relative-time";
import { gradeText } from "@/server/assignments/format";
import type { ClassNews } from "@/server/classes/service";
import type { ClassRole } from "@/server/policy";

export type ClassItem = {
  id: string;
  name: string;
  section: string | null;
  teacher: string;
  role: ClassRole;
  students: number;
};

export type ClassLine = { rank: number; text: string; work?: string };

/** The one thing worth knowing about a class now, and how much it matters (0 is most). */
export function newsOf(
  c: ClassItem,
  n: ClassNews | undefined,
  now: Date,
  timeZone: string,
): ClassLine {
  if (n?.live) return { rank: 0, text: "Meeting now" };
  if (n?.toGrade) return { rank: 1, text: `${n.toGrade} to grade` };
  if (n?.returned)
    return {
      rank: 1,
      text: `${n.returned.title}: ${gradeText(n.returned.grade, n.returned.points) || "returned"}`,
      work: n.returned.id,
    };
  if (n?.due)
    return {
      rank: 2,
      text: `Due ${dayWord(n.due.at, now, timeZone)}, ${clock(n.due.at, timeZone)}: ${n.due.title}`,
      work: n.due.id,
    };
  return {
    rank: 3,
    text:
      c.role === "student"
        ? "Nothing due"
        : `${c.students} ${c.students === 1 ? "student" : "students"}`,
  };
}

/** What needs attention first; otherwise the order they came in. */
export function byNews(
  classes: ClassItem[],
  news: Map<string, ClassNews>,
  now: Date,
  timeZone: string,
) {
  return classes
    .map((c) => ({ c, news: newsOf(c, news.get(c.id), now, timeZone), live: news.get(c.id)?.live }))
    .sort((a, b) => a.news.rank - b.news.rank);
}

/** A class on Home: one line, and what it needs. */
export function ClassRow({ c, news }: { c: ClassItem; news: ClassLine }) {
  return (
    <li>
      <Link
        // The line about one piece of work opens that work.
        href={news.work ? `/classes/${c.id}/assignments/${news.work}` : `/classes/${c.id}`}
        className="-mx-3 flex min-h-16 items-center gap-4 rounded-lg px-3 py-2 hover:bg-surface"
      >
        <ClassTile id={c.id} name={c.name} size={40} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{c.name}</span>
          <span className={cn("block truncate text-sm", toneOf(news))}>{news.text}</span>
        </span>
      </Link>
    </li>
  );
}

const toneOf = (news: ClassLine) => (news.rank < 2 ? "font-medium text-accent" : "text-text-2");

/** A class on the page of all classes, in its own color. */
export function ClassCard({ c, news, live }: { c: ClassItem; news: ClassLine; live?: string }) {
  const sub = [c.section, c.role === "owner" ? null : c.teacher].filter(Boolean).join(", ");
  return (
    <li className="relative flex flex-col overflow-hidden rounded-xl border border-border-subtle bg-bg hover:border-border-strong">
      <Link
        href={`/classes/${c.id}`}
        className="flex flex-1 flex-col rounded-xl after:absolute after:inset-0 after:rounded-xl"
      >
        <span
          className="flex min-h-28 flex-col justify-end px-5 py-4 text-white"
          style={{ background: deepFor(c.id) }}
        >
          <span className="line-clamp-2 font-display text-xl leading-tight tracking-tight wrap-anywhere">
            {c.name}
          </span>
          {sub ? <span className="mt-0.5 truncate text-sm">{sub}</span> : null}
        </span>
        <span className={cn("line-clamp-2 min-h-14 px-5 py-4", toneOf(news))}>{news.text}</span>
      </Link>
      {live ? (
        <a
          href={`/m/${live}`}
          className={buttonVariants({ size: "lg", className: "relative z-10 mx-5 mb-5" })}
        >
          Join<span className="sr-only"> the {c.name} meeting</span>
        </a>
      ) : null}
    </li>
  );
}
