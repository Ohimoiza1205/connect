import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { newBoard } from "@/server/actions/boards";
import { listBoards, type BoardListItem } from "@/server/boards/service";
import { SLOW_DOWN } from "@/server/limits";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Boards" };

const ROLE_LABEL = { owner: "Owner", editor: "Can edit", viewer: "Can view" } as const;

function BoardRows({ items, timeZone }: { items: BoardListItem[]; timeZone: string }) {
  const fmt = new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  });
  return (
    <ul className="mt-2 divide-y divide-border-subtle rounded-md border border-border-subtle">
      {items.map((b) => (
        <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
          <div className="min-w-0">
            <Link href={`/boards/${b.id}`} className="font-medium hover:underline">
              {b.title}
            </Link>
            <p className="text-sm text-muted">
              {b.meetingTitle ? `From the meeting "${b.meetingTitle}". ` : ""}
              {b.role === "owner" ? "" : `Shared by ${b.ownerName}. `}
              Changed {fmt.format(b.editedAt)}
            </p>
          </div>
          <span className="text-sm text-text-2">{ROLE_LABEL[b.role]}</span>
        </li>
      ))}
    </ul>
  );
}

export default async function BoardsPage({ searchParams }: PageProps<"/boards">) {
  const { slow } = await searchParams;
  const { user } = await requireActiveUser();
  const boards = await listBoards(user.id);
  const mine = boards.filter((b) => b.role === "owner");
  const shared = boards.filter((b) => b.role !== "owner");
  const timeZone = user.timeZone ?? "UTC";
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Boards</h1>
        <form action={newBoard}>
          <Button type="submit">New board</Button>
        </form>
      </div>
      {slow ? <p role="alert">{SLOW_DOWN}</p> : null}
      <section aria-labelledby="mine-h">
        <h2 id="mine-h" className="text-base font-semibold">
          Your boards
        </h2>
        {mine.length > 0 ? (
          <BoardRows items={mine} timeZone={timeZone} />
        ) : (
          <p className="mt-2 text-sm text-text-2">
            No boards yet. A board is a shared page to draw, write and teach on. Boards you use in
            meetings also appear here.
          </p>
        )}
      </section>
      {shared.length > 0 ? (
        <section aria-labelledby="shared-h">
          <h2 id="shared-h" className="text-base font-semibold">
            Shared with you
          </h2>
          <BoardRows items={shared} timeZone={timeZone} />
        </section>
      ) : null}
    </div>
  );
}
