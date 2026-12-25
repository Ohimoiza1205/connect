import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BoardPage } from "@/components/board/board-page";
import { lessonOf } from "@/lib/board/lessons";
import { serverEnv } from "@/lib/env";
import { peopleFor } from "@/server/home/people";
import { boardMembers, boardPlace, listVersions, openBoard } from "@/server/boards/service";
import { db } from "@/server/db";
import { canOnBoard } from "@/server/policy";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Board" };

/** A whiteboard, full screen. Access is checked here and again by the ticket route. */
export default async function BoardRoute({ params, searchParams }: PageProps<"/boards/[id]">) {
  const { user } = await requireActiveUser();
  const [{ id }, { lesson }] = await Promise.all([params, searchParams]);
  const opened = await openBoard(id, user);
  if (!opened) notFound();
  const { board, role, locked } = opened;
  const ctx = { role, viewersCanExport: board.viewersCanExport, locked };
  const isOwner = canOnBoard(ctx, "change_permissions").allowed;
  const canRestore = canOnBoard(ctx, "restore_version").allowed;
  const [members, versions, meeting, place, people] = await Promise.all([
    isOwner ? boardMembers(id) : null,
    canRestore ? listVersions(id) : null,
    board.meetingId
      ? db().meeting.findUnique({ where: { id: board.meetingId }, select: { title: true } })
      : null,
    board.meetingId ? null : boardPlace(id, user.id),
    isOwner && !board.meetingId ? peopleFor(user, 12) : [],
  ]);
  return (
    <BoardPage
      boardId={id}
      title={board.title}
      role={role}
      locked={locked}
      place={place}
      canExport={canOnBoard(ctx, "export").allowed}
      userName={user.name}
      lesson={role === "owner" && board.sizeBytes === 0 ? lessonOf(lesson)?.id : undefined}
      meetingTitle={meeting?.title ?? null}
      link={`${serverEnv().APP_URL}/boards/${id}`}
      timeZone={user.timeZone ?? "UTC"}
      sharing={
        isOwner && !board.meetingId && members
          ? {
              linkAccess: board.linkAccess as "none" | "view" | "edit",
              viewersCanExport: board.viewersCanExport,
              members: members.map((m) => ({
                id: m.id,
                name: m.user.name,
                role: m.role,
                direct: m.direct,
              })),
              people: people
                .filter((p) => !members.some((m) => m.userId === p.id && m.role !== "removed"))
                .map(({ id: personId, name }) => ({ id: personId, name })),
            }
          : null
      }
      versions={
        versions?.map((v) => ({
          id: v.id,
          kind: v.kind,
          label: v.label,
          createdAt: v.createdAt.toISOString(),
        })) ?? null
      }
    />
  );
}
