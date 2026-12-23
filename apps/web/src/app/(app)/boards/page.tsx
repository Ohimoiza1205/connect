import type { Metadata } from "next";
import Link from "next/link";
import { AppIcon } from "@/components/app/icons";
import { Button } from "@/components/ui/button";
import { dayWord } from "@/lib/relative-time";
import { newBoard } from "@/server/actions/boards";
import { listBoards, type BoardListItem } from "@/server/boards/service";
import { SLOW_DOWN } from "@/server/limits";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Whiteboards" };

function BoardRows({
  items,
  timeZone,
  now,
}: {
  items: BoardListItem[];
  timeZone: string;
  now: Date;
}) {
  return (
    <ul className="mt-2 divide-y divide-border-subtle">
      {items.map((b) => {
        const facts = [
          b.role === "owner" ? "" : `${b.ownerName}'s`,
          b.meetingTitle ? `from ${b.meetingTitle}` : "",
          b.role === "viewer" ? "view only" : "",
        ].filter(Boolean);
        return (
          <li key={b.id}>
            <Link
              href={`/boards/${b.id}`}
              className="-mx-3 flex min-h-16 items-center gap-4 rounded-md px-3 py-2.5 hover:bg-surface"
            >
              <AppIcon name="boards" size={24} className="text-accent" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{b.title}</span>
                {facts.length > 0 ? (
                  <span className="block truncate text-sm text-text-2">{facts.join(", ")}</span>
                ) : null}
              </span>
              <span className="text-right text-sm text-text-2">
                Changed {dayWord(b.editedAt, now, timeZone)}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export default async function BoardsPage({ searchParams }: PageProps<"/boards">) {
  const { slow } = await searchParams;
  const { user } = await requireActiveUser();
  const boards = await listBoards(user.id);
  const mine = boards.filter((b) => b.role === "owner");
  const shared = boards.filter((b) => b.role !== "owner");
  const props = { timeZone: user.timeZone ?? "UTC", now: new Date() };
  return (
    <div className="max-w-3xl space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[1.75rem] leading-tight font-semibold tracking-tight">Whiteboards</h1>
        <form action={newBoard}>
          <Button type="submit" size="lg">
            <AppIcon name="plus" />
            New whiteboard
          </Button>
        </form>
      </div>
      {slow ? <p role="alert">{SLOW_DOWN}</p> : null}
      {mine.length > 0 ? (
        <section aria-labelledby="mine-h">
          <h2
            id="mine-h"
            className={shared.length > 0 ? "text-lg font-semibold tracking-tight" : "sr-only"}
          >
            Yours
          </h2>
          <BoardRows items={mine} {...props} />
        </section>
      ) : (
        <p className="text-text-2">
          Draw, write and teach on one page, alone or together. Whiteboards from your meetings are
          kept here too.
        </p>
      )}
      {shared.length > 0 ? (
        <section aria-labelledby="shared-h">
          <h2 id="shared-h" className="text-lg font-semibold tracking-tight">
            Shared with you
          </h2>
          <BoardRows items={shared} {...props} />
        </section>
      ) : null}
    </div>
  );
}
