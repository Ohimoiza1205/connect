import { SteadyForm } from "@/components/ui/steady-form";
import { FreshPictures } from "@/components/board/fresh-pictures";
import type { Metadata } from "next";
import { BoardTile } from "@/components/board/board-tile";
import { AppIcon } from "@/components/app/icons";
import { LessonPicture } from "@/components/board/lesson-picture";
import { OnceForm } from "@/components/ui/once-form";
import { LESSONS } from "@/lib/board/lessons";
import { dayWord } from "@/lib/relative-time";
import { newBoard } from "@/server/actions/boards";
import { listBoards, type BoardListItem } from "@/server/boards/service";
import { SLOW_DOWN } from "@/server/limits";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Whiteboards" };

const capital = (s: string) => s[0]!.toUpperCase() + s.slice(1);

export default async function BoardsPage({ searchParams }: PageProps<"/boards">) {
  const { slow } = await searchParams;
  const { user } = await requireActiveUser();
  const boards = await listBoards(user.id);
  const mine = boards.filter((b) => b.role === "owner");
  const shared = boards.filter((b) => b.role !== "owner");
  const now = new Date();
  const tile = (b: BoardListItem) => (
    <BoardTile
      key={b.id}
      id={b.id}
      title={b.title}
      editedAt={b.editedAt}
      drawn={b.drawn}
      line={[
        capital(dayWord(b.editedAt, now, user.timeZone ?? "UTC")),
        b.role === "owner" ? null : b.ownerName,
        b.meetingTitle ? `from ${b.meetingTitle}` : null,
        b.role === "viewer" ? "view only" : null,
      ]
        .filter(Boolean)
        .join(", ")}
    />
  );
  return (
    <div className="space-y-10">
      <h1 className="text-[1.75rem] leading-tight font-semibold tracking-tight">Whiteboards</h1>
      <FreshPictures />
      {slow ? <p role="alert">{SLOW_DOWN}</p> : null}
      <section aria-labelledby="mine-h">
        <h2
          id="mine-h"
          className={shared.length > 0 ? "mb-4 text-lg font-semibold tracking-tight" : "sr-only"}
        >
          Yours
        </h2>
        <ul className={GRID}>
          <li>
            <SteadyForm action={newBoard.bind(null, undefined)}>
              <button
                type="submit"
                className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 rounded-lg bg-accent-subtle font-medium text-accent hover:brightness-[0.97]"
              >
                <AppIcon name="plus" size={28} />
                New whiteboard
              </button>
            </SteadyForm>
          </li>
          {mine.map(tile)}
        </ul>
      </section>
      {shared.length > 0 ? (
        <section aria-labelledby="shared-h">
          <h2 id="shared-h" className="mb-4 text-lg font-semibold tracking-tight">
            Shared with you
          </h2>
          <ul className={GRID}>{shared.map(tile)}</ul>
        </section>
      ) : null}
      <details className="group border-t border-border-subtle pt-3">
        <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 [&::-webkit-details-marker]:hidden">
          <h2 className="text-lg font-semibold tracking-tight">Ready-made lessons</h2>
          <AppIcon
            name="chevronRight"
            className="text-muted transition-transform group-open:rotate-90"
          />
        </summary>
        <ul className={`${GRID} mt-4`}>
          {LESSONS.map((l) => (
            <li key={l.id}>
              <OnceForm action={newBoard.bind(null, l.id)}>
                <button type="submit" className="group block w-full rounded-lg text-left">
                  <LessonPicture id={l.id} className="group-hover:border-accent" />
                  <span className="mt-2.5 block truncate font-medium group-hover:underline">
                    {l.name}
                  </span>
                  <span className="block text-sm text-text-2">{l.subject}</span>
                </button>
              </OnceForm>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}

const GRID = "grid grid-cols-2 gap-x-4 gap-y-7 md:grid-cols-3 lg:gap-x-6 xl:grid-cols-4";
