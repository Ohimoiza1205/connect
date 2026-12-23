import { headers } from "next/headers";
import {
  addWorkItem,
  assignmentInClass,
  autosaveWorkText,
  editable,
  submissionFor,
} from "@/server/assignments/service";
import { audit } from "@/server/audit";
import { json, sameOrigin } from "@/server/calls/http";
import { classFor, clip, storeFile } from "@/server/classes/service";
import { noSpace, receiveUpload } from "@/server/classes/upload";
import { readJson } from "@/server/body";
import { db } from "@/server/db";
import { consume } from "@/server/rate";
import { getActiveSession } from "@/server/session";
import { stampOf } from "@/server/stamp";

/** 20,000 characters, each at most a few bytes. */
const MAX_TEXT_BYTES = 100_000;

type Ctx = { params: Promise<{ id: string; aid: string }> };

/** A student adds a file to their own work (ASG-02). Only while the work is not handed in. */
export async function POST(req: Request, ctx: Ctx) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const session = await getActiveSession();
  if (!session) return json({ error: "forbidden" }, 403);
  const { id, aid } = await ctx.params;
  const view = await classFor(id, session.user.id, "submit_work");
  const assignment = view ? await assignmentInClass(aid, id, view.role) : null;
  if (!assignment) return json({ error: "Not found." }, 404);
  if (!editable(await submissionFor(aid, session.user.id))) {
    return json({ error: "This work is turned in. Take it back first to change it." }, 409);
  }
  return receiveUpload(req, session.user.id, id, async (up) => {
    const fileId = await storeFile(session.user.id, up);
    if (!fileId) return noSpace();
    const ok = await addWorkItem(aid, session.user.id, {
      kind: "file",
      title: up.title ?? up.name,
      fileId,
    });
    if (!ok) {
      await db().storedFile.delete({ where: { id: fileId } });
      return json({ error: "You can add up to 20 items, and only before you turn in." }, 409);
    }
    await audit("file_uploaded", {
      actorId: session.user.id,
      targetId: id,
      headers: await headers(),
      meta: { bytes: up.bytes.length, mime: up.mime },
    });
    return json({ ok: true });
  });
}

/** The assignment, for a student who may work on it. Signed out is its own answer: see lib/draft. */
async function forStudent(ctx: Ctx) {
  const session = await getActiveSession();
  if (!session) return { error: json({ error: "signed_out" }, 401) };
  const { id, aid } = await ctx.params;
  const view = await classFor(id, session.user.id, "submit_work");
  const assignment = view ? await assignmentInClass(aid, id, view.role) : null;
  if (!assignment) return { error: json({ error: "not_found" }, 404) };
  return { aid, userId: session.user.id };
}

/** My answer as it is stored now. */
export async function GET(_req: Request, ctx: Ctx) {
  const r = await forStudent(ctx);
  if ("error" in r) return r.error;
  const value = { text: (await submissionFor(r.aid, r.userId))?.text ?? "" };
  return json({ value, stamp: stampOf(value) });
}

/** Saves a typed answer while the student is still writing it. */
export async function PATCH(req: Request, ctx: Ctx) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const r = await forStudent(ctx);
  if ("error" in r) return r.error;
  const body = (await readJson(req, MAX_TEXT_BYTES)) as { text?: unknown; stamp?: unknown } | null;
  if (typeof body?.text !== "string" || typeof body.stamp !== "string") {
    return json({ error: "bad_request" }, 400);
  }
  if (!(await consume(`autosave:${r.userId}`, 600, 600))) return json({ error: "too_many" }, 429);
  const text = clip(body.text, 20_000) ?? "";
  const done = await autosaveWorkText(r.aid, r.userId, text, body.stamp);
  if (done === "ok") return json({ stamp: stampOf({ text }) });
  if (done === "turned_in") return json({ error: "turned_in" }, 409);
  return json({ error: "stale", value: done.value, stamp: stampOf(done.value) }, 409);
}
