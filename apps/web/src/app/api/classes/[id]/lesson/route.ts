import { headers } from "next/headers";
import { audit } from "@/server/audit";
import { drawBoard, svgHeaders } from "@/server/boards/draw";
import { json, sameOrigin } from "@/server/calls/http";
import { lessonState, lessonToShare, reopenLesson, settleLesson } from "@/server/classes/lesson";
import { addFileMaterial, classFor } from "@/server/classes/service";
import { noSpace, receiveUpload } from "@/server/classes/upload";
import { classPeople } from "@/server/notify/people";
import { notify } from "@/server/notify/service";
import { consume } from "@/server/rate";
import { getActiveSession } from "@/server/session";

type Ctx = { params: Promise<{ id: string }> };

/** A teacher of this class, and the moment of the board they are looking at. */
async function teacher(req: Request, ctx: Ctx) {
  const session = await getActiveSession();
  if (!session) return null;
  const { id } = await ctx.params;
  const view = await classFor(id, session.user.id, "add_material");
  if (!view) return null;
  const at = new Date(new URL(req.url).searchParams.get("at") ?? "");
  return { user: session.user, view, id, at: Number.isNaN(at.getTime()) ? null : at };
}

/** What there is to share (JSON), or with `at` the full picture of it. Teachers only (D-055). */
export async function GET(req: Request, ctx: Ctx) {
  const t = await teacher(req, ctx);
  if (!t) return json({ error: "not_found" }, 404);
  const offer = await lessonToShare(t.id);
  if (!t.at) return json({ offer });
  if (!offer || offer.editedAt !== t.at.toISOString()) return json({ error: "changed" }, 409);
  if (!(await consume(`picture:${t.user.id}`, 200, 600))) return json({ error: "slow_down" }, 429);
  const state = await lessonState(t.id, t.at);
  const svg = state ? await drawBoard(state, true) : null;
  if (!svg) return json({ error: "changed" }, 409);
  return new Response(svg, { headers: svgHeaders("no-store") });
}

/**
 * Gives the class the picture the teacher saw. It is a file like any other the teacher adds: it
 * holds nothing that was erased, nobody can draw on it, and removing it removes it.
 */
export async function POST(req: Request, ctx: Ctx) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const t = await teacher(req, ctx);
  if (!t) return json({ error: "Not found." }, 404);
  const { user, view, id, at } = t;
  if (!at) return json({ error: "Try again." }, 400);
  return receiveUpload(req, user.id, id, async (up) => {
    if (up.mime !== "image/png") return json({ error: "Try again." }, 415);
    const offer = await lessonToShare(id);
    if (offer?.editedAt !== at.toISOString() || !(await settleLesson(id, at))) {
      return json({ error: "changed" }, 409);
    }
    const added = await addFileMaterial(
      id,
      user.id,
      { title: up.title, description: null },
      up,
    ).catch(async (e: unknown) => {
      await reopenLesson(id, at);
      throw e;
    });
    if (!added) {
      await reopenLesson(id, at);
      return noSpace();
    }
    await audit("file_uploaded", {
      actorId: user.id,
      targetId: id,
      headers: await headers(),
      meta: { bytes: up.bytes.length, mime: up.mime },
    });
    await notify(await classPeople(id, "everyone"), {
      type: "class_post",
      title: `${user.name} shared the whiteboard from ${view.classroom.name}`,
      href: `/classes/${id}/classwork`,
      actorId: user.id,
    });
    return json({ ok: true });
  });
}

/** "Not this time": this lesson is not offered again unless something more is drawn. */
export async function DELETE(req: Request, ctx: Ctx) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const t = await teacher(req, ctx);
  if (!t) return json({ error: "not_found" }, 404);
  if (!t.at) return json({ error: "bad_request" }, 400);
  await settleLesson(t.id, t.at);
  return json({ ok: true });
}
