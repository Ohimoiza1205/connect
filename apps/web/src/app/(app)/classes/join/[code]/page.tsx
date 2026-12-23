import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { SingleButtonForm } from "@/components/classes/forms";
import { joinByLinkAction } from "@/server/actions/classes";
import { isClassCode } from "@/server/classes/code";
import { db } from "@/server/db";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Join class" };

/** A class join link (CLS-02). Joining needs a press, so link previews never join anyone. */
export default async function JoinClassPage({ params }: { params: Promise<{ code: string }> }) {
  const { user } = await requireActiveUser();
  const { code } = await params;
  if (!isClassCode(code)) notFound();
  const c = await db().classroom.findUnique({
    where: { code },
    include: { owner: { select: { name: true } } },
  });
  if (!c || c.archivedAt) notFound();
  const member = await db().classMember.findUnique({
    where: { classId_userId: { classId: c.id, userId: user.id } },
  });
  if (member?.state === "active") redirect(`/classes/${c.id}`);
  return (
    <div className="max-w-xl space-y-4">
      <h1 className="text-[1.75rem] leading-tight font-semibold tracking-tight">Join {c.name}</h1>
      <p className="text-text-2">
        {c.section ? `${c.section}. ` : ""}Teacher: {c.owner.name}.
        {c.joinApproval ? " A teacher approves new members." : ""}
      </p>
      {member?.state === "pending" ? (
        <p role="status">You asked to join. A teacher will approve you soon.</p>
      ) : (
        <SingleButtonForm action={joinByLinkAction.bind(null, code)} label="Join class" />
      )}
    </div>
  );
}
