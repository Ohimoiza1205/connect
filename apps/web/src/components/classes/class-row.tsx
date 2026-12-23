import Link from "next/link";
import { ClassTile } from "@/components/app/avatar";
import { AppIcon } from "@/components/app/icons";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/cn";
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

export function ClassRow({
  c,
  news,
  live,
  small = false,
}: {
  c: ClassItem;
  news: ClassLine;
  live?: string;
  small?: boolean;
}) {
  const sub = [c.section, c.role === "owner" ? null : c.teacher].filter(Boolean).join(", ");
  const tone = news.rank < 2 ? "font-medium text-accent" : "text-text-2";
  return (
    <li className="flex items-center gap-3">
      <Link
        // On Home the line about one piece of work opens that work.
        href={small && news.work ? `/classes/${c.id}/assignments/${news.work}` : `/classes/${c.id}`}
        className={cn(
          "-mx-3 flex min-w-0 flex-1 items-center gap-4 rounded-lg px-3 hover:bg-surface",
          small ? "min-h-16 py-2" : "min-h-20 py-3",
        )}
      >
        <ClassTile id={c.id} name={c.name} size={small ? 40 : 52} />
        <span className="min-w-0 flex-1">
          <span className={cn("block truncate font-medium", !small && "text-lg")}>{c.name}</span>
          {small ? (
            <span className={cn("block truncate text-sm", tone)}>{news.text}</span>
          ) : (
            <>
              {sub ? <span className="block truncate text-text-2">{sub}</span> : null}
              <span className={cn("block truncate md:hidden", tone)}>{news.text}</span>
            </>
          )}
        </span>
        {small ? null : (
          <>
            <span className={cn("max-w-[45%] truncate max-md:hidden", tone)}>{news.text}</span>
            {live ? null : <AppIcon name="chevronRight" className="text-muted" />}
          </>
        )}
      </Link>
      {live && !small ? (
        <a href={`/m/${live}`} className={buttonVariants({ size: "lg" })}>
          Join<span className="sr-only"> the {c.name} meeting</span>
        </a>
      ) : null}
    </li>
  );
}
