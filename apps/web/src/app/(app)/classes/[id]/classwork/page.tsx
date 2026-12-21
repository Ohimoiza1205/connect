import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AddMaterial } from "@/components/classes/material-forms";
import { addBoardAction, addLinkAction, deleteMaterialAction } from "@/server/actions/classes";
import { ALLOWED_TEXT, MAX_FILE_BYTES } from "@/server/classes/files";
import { classForMember, materials } from "@/server/classes/service";
import { db } from "@/server/db";
import { canInClass } from "@/server/policy";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Classwork" };

function size(bytes: number) {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** Classwork (CLS-05): files, links and whiteboards. Assignments arrive in Phase 12. */
export default async function ClassworkPage({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireActiveUser();
  const { id } = await params;
  const view = await classForMember(id, user.id);
  if (!view) notFound();
  const { classroom: c, role } = view;
  const canAdd = canInClass(
    {
      role,
      archived: Boolean(c.archivedAt),
      settings: { studentsCanPost: c.studentsCanPost, studentsCanComment: c.studentsCanComment },
    },
    "add_material",
  ).allowed;
  const [items, boards] = await Promise.all([
    materials(c.id),
    canAdd
      ? db().board.findMany({
          where: { ownerId: user.id, meetingId: null },
          orderBy: { updatedAt: "desc" },
          select: { id: true, title: true },
          take: 100,
        })
      : [],
  ]);
  return (
    <div className="space-y-6">
      {canAdd ? (
        <AddMaterial
          classId={c.id}
          addLink={addLinkAction.bind(null, c.id)}
          addBoard={addBoardAction.bind(null, c.id)}
          boards={boards}
          allowedText={ALLOWED_TEXT}
          maxMb={MAX_FILE_BYTES / 1024 / 1024}
        />
      ) : null}
      <section aria-labelledby="mat-h">
        <h2 id="mat-h" className="text-base font-semibold">
          Materials
        </h2>
        {items.length === 0 ? (
          <p className="mt-2 text-sm text-text-2">No materials yet.</p>
        ) : (
          <ul className="mt-2 divide-y divide-border-subtle rounded-md border border-border-subtle">
            {items.map((m) => (
              <li
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
              >
                <div className="min-w-0">
                  {m.kind === "file" && m.file ? (
                    <a href={`/api/files/${m.file.id}`} className="font-medium hover:underline">
                      {m.title}
                    </a>
                  ) : m.kind === "board" && m.board ? (
                    <Link href={`/boards/${m.board.id}`} className="font-medium hover:underline">
                      {m.title}
                    </Link>
                  ) : m.url ? (
                    <a
                      href={m.url}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="font-medium hover:underline"
                    >
                      {m.title}
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  ) : (
                    <span className="font-medium">{m.title}</span>
                  )}
                  <p className="text-sm text-muted">
                    {m.kind === "file" && m.file
                      ? `File, ${size(m.file.sizeBytes)}. `
                      : m.kind === "board"
                        ? `Whiteboard${role === "student" ? ", view only" : ""}. `
                        : m.url
                          ? `Link to ${new URL(m.url).hostname}. `
                          : ""}
                    Added by {m.author.name}
                  </p>
                </div>
                {canAdd ? (
                  <form action={deleteMaterialAction.bind(null, c.id, m.id)}>
                    <button type="submit" className="text-sm text-text-2 hover:text-danger">
                      Remove<span className="sr-only"> {m.title}</span>
                    </button>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        {items.some((m) => m.kind === "file") ? (
          <p className="mt-2 text-xs text-muted">
            Files are checked for type and size when they are added. Virus scanning is not set up
            yet, so only open files from people you trust.
          </p>
        ) : null}
      </section>
    </div>
  );
}
