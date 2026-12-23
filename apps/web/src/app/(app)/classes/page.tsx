import type { Metadata } from "next";
import Link from "next/link";
import { JoinClassForm } from "@/components/classes/forms";
import { buttonVariants } from "@/components/ui/button";
import { pairFor } from "@/lib/person-colour";
import { clock, dayWord } from "@/lib/relative-time";
import { joinClassAction } from "@/server/actions/classes";
import { classNews, listClasses } from "@/server/classes/service";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Classes" };

type Item = Awaited<ReturnType<typeof listClasses>>[number];
type News = Awaited<ReturnType<typeof classNews>>;

export default async function ClassesPage() {
  const { user } = await requireActiveUser();
  const now = new Date();
  const timeZone = user.timeZone ?? "UTC";
  const [all, news] = await Promise.all([listClasses(user.id), classNews(user.id, now)]);
  const active = all.filter((c) => !c.archived && !c.pending);
  const waiting = all.filter((c) => c.pending && !c.archived);
  const teaching = active.filter((c) => c.role !== "student");
  const learning = active.filter((c) => c.role === "student");
  const archived = all.filter((c) => c.archived && !c.pending);
  const list = (items: Item[]) => (
    <ul className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {items.map((c) => (
        <ClassBlock key={c.id} item={c} news={news} now={now} timeZone={timeZone} />
      ))}
    </ul>
  );
  // Someone in only one kind of class does not need to be told which kind it is.
  const both = teaching.length > 0 && learning.length > 0;
  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-5">
        <h1 className="text-[1.75rem] leading-tight font-semibold tracking-tight">Classes</h1>
        <div className="flex flex-wrap items-end gap-3">
          <JoinClassForm action={joinClassAction} />
          <Link href="/classes/new" className={buttonVariants({ size: "lg" })}>
            Create class
          </Link>
        </div>
      </div>
      {waiting.length > 0 ? (
        <ul className="space-y-2">
          {waiting.map((c) => (
            <li key={c.id} className="rounded-lg bg-surface px-4 py-3">
              <span className="font-medium">{c.name}</span>{" "}
              <span className="text-text-2">Waiting for {c.teacher} to let you in.</span>
            </li>
          ))}
        </ul>
      ) : null}
      {active.length === 0 && waiting.length === 0 ? (
        <p className="max-w-lg text-text-2">
          Type the code your teacher gave you to join their class. If you teach, create a class and
          share its code.
        </p>
      ) : null}
      {teaching.length > 0 ? (
        <section aria-labelledby="teach-h">
          <h2 id="teach-h" className={both ? "text-lg font-semibold tracking-tight" : "sr-only"}>
            Teaching
          </h2>
          {list(teaching)}
        </section>
      ) : null}
      {learning.length > 0 ? (
        <section aria-labelledby="learn-h">
          <h2 id="learn-h" className={both ? "text-lg font-semibold tracking-tight" : "sr-only"}>
            Enrolled
          </h2>
          {list(learning)}
        </section>
      ) : null}
      {archived.length > 0 ? (
        <section aria-labelledby="arch-h">
          <h2 id="arch-h" className="text-lg font-semibold tracking-tight">
            Archived
          </h2>
          <ul className="mt-1">
            {archived.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/classes/${c.id}`}
                  className="flex min-h-11 items-center gap-3 text-text-2 hover:underline"
                >
                  {[c.name, c.section].filter(Boolean).join(", ")}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

/** A class in its own colour, with the one thing that is next in it. */
function ClassBlock({
  item: c,
  news,
  now,
  timeZone,
}: {
  item: Item;
  news: News;
  now: Date;
  timeZone: string;
}) {
  const pair = pairFor(c.id);
  const n = news.get(c.id);
  const teacher = c.role !== "student";
  const next = teacher
    ? n?.toGrade
      ? `${n.toGrade} to grade`
      : `${c.students} ${c.students === 1 ? "student" : "students"}`
    : n?.due
      ? `Due ${dayWord(n.due.at, now, timeZone)}, ${clock(n.due.at, timeZone)}: ${n.due.title}`
      : "Nothing due";
  return (
    <li>
      <Link
        href={`/classes/${c.id}`}
        className="flex h-40 flex-col rounded-xl p-5 transition-transform duration-100 hover:brightness-[0.97] active:scale-[0.99]"
        style={{ background: `var(--pair-${pair}-bg)`, color: `var(--pair-${pair}-fg)` }}
      >
        <span className="line-clamp-2 text-xl leading-snug font-semibold tracking-tight">
          {c.name}
        </span>
        <span className="mt-0.5 truncate">
          {[c.section, teacher && c.role === "owner" ? null : c.teacher].filter(Boolean).join(", ")}
        </span>
        <span className="mt-auto truncate font-medium">{next}</span>
      </Link>
    </li>
  );
}
