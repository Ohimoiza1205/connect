import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NewAssignment } from "@/components/classes/new-assignment";
import {
  addAttachmentBoardAction,
  addAttachmentLinkAction,
  assignAction,
  assignLaterAction,
  keepAssignmentAction,
} from "@/server/actions/assignments";
import { topicsOf } from "@/server/assignments/service";
import { ALLOWED_TEXT, MAX_FILE_BYTES } from "@/server/classes/files";
import { classFor } from "@/server/classes/service";
import { db } from "@/server/db";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Create assignment" };

export default async function NewAssignmentPage({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireActiveUser();
  const { id } = await params;
  const view = await classFor(id, user.id, "create_assignment");
  if (!view) notFound();
  const topics = await topicsOf(id, view.role);
  const boards = await db().board.findMany({
    where: { ownerId: user.id, meetingId: null },
    orderBy: { updatedAt: "desc" },
    select: { id: true, title: true },
    take: 100,
  });
  return (
    <section aria-labelledby="new-h" className="space-y-4">
      <h2 id="new-h" className="text-[1.75rem] leading-tight font-semibold tracking-tight">
        Create assignment
      </h2>
      <NewAssignment
        classId={id}
        me={user.id}
        timeZone={user.timeZone ?? "UTC"}
        boards={boards}
        allowedText={ALLOWED_TEXT}
        maxMb={MAX_FILE_BYTES / 1024 / 1024}
        keep={keepAssignmentAction.bind(null, id)}
        addLink={addAttachmentLinkAction.bind(null, id)}
        addBoard={addAttachmentBoardAction.bind(null, id)}
        assign={assignAction.bind(null, id)}
        schedule={assignLaterAction.bind(null, id)}
        topics={topics}
      />
    </section>
  );
}
