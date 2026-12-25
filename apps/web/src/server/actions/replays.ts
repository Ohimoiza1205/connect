"use server";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { audit } from "@/server/audit";
import {
  deleteLesson,
  lessonForViewer,
  renameLesson,
  shareLesson,
  takeVoiceOut,
} from "@/server/replay/service";
import { requireActiveUser } from "@/server/session";
import { db } from "@/server/db";

async function lesson(id: string, right: "manage" | "remove") {
  const { user } = await requireActiveUser();
  const found = await lessonForViewer(id, user.id);
  if (!found?.rights[right]) notFound();
  return { user, found };
}
const note = async (actorId: string, targetId: string, action: string) =>
  audit("meeting_moderated", { actorId, targetId, headers: await headers(), meta: { action } });

export async function deleteLessonAction(id: string) {
  const { user, found } = await lesson(id, "remove");
  await deleteLesson(id);
  await note(user.id, found.meetingId, "lesson_deleted");
  revalidatePath("/", "layout");
}

export async function shareLessonAction(id: string, shared: boolean) {
  const { user, found } = await lesson(id, "manage");
  await shareLesson(id, shared);
  await note(user.id, found.meetingId, shared ? "lesson_shared" : "lesson_private");
  revalidatePath("/", "layout");
}

export async function renameLessonAction(id: string, formData: FormData) {
  await lesson(id, "manage");
  const title = String(formData.get("title") ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
  if (title) await renameLesson(id, title);
  revalidatePath("/", "layout");
}

/** One's own voice, at any time and without asking; a teacher can take any voice out. */
export async function takeVoiceOutAction(id: string, voiceId: string) {
  const { user } = await requireActiveUser();
  const v = await db().replayVoice.findFirst({
    where: { id: voiceId, replayId: id },
    select: { userId: true, replay: { select: { meetingId: true } } },
  });
  if (!v) return;
  if (v.userId !== user.id) await lesson(id, "manage");
  await takeVoiceOut(id, voiceId);
  await note(user.id, v.replay.meetingId, "lesson_voice_removed");
  revalidatePath("/", "layout");
}
