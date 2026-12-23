import { z } from "zod";
import { readJson } from "@/server/body";
import { json, sameOrigin } from "@/server/calls/http";
import { isMeetingCode } from "@/server/meetings/code";
import {
  LIMITS,
  addNote,
  addTodo,
  notebookAccess,
  plausibleDue,
  readNotebook,
  removeEntry,
  savePlan,
  tickTodo,
  type Written,
} from "@/server/meetings/notebook";
import { consume } from "@/server/rate";
import { getActiveSession } from "@/server/session";

type Ctx = { params: Promise<{ code: string }> };

/** Everyone who may not read a meeting gets the same answer as for one that does not exist. */
async function load(req: Request, ctx: Ctx) {
  // Browsers send no Origin when a page reads from its own site.
  if (req.method !== "GET" && !sameOrigin(req))
    return { error: json({ error: "bad_origin" }, 403) };
  const { code } = await ctx.params;
  const session = await getActiveSession();
  const access = session && isMeetingCode(code) ? await notebookAccess(code, session.user) : null;
  return access ? { access } : { error: json({ error: "not_found" }, 404) };
}

const answer = async (code: string, user: { id: string; name: string; email: string }) => {
  const again = await notebookAccess(code, user);
  return again ? json(await readNotebook(again)) : json({ error: "not_found" }, 404);
};
const STATUS: Record<Exclude<Written, "ok">, number> = {
  forbidden: 403,
  full: 422,
  not_theirs: 422,
};

const tooMany = async (userId: string) => !(await consume(`notebook:${userId}`, 240, 600));

export async function GET(req: Request, ctx: Ctx) {
  const r = await load(req, ctx);
  return "error" in r ? r.error : json(await readNotebook(r.access));
}

const add = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("note"), text: z.string().trim().min(1).max(LIMITS.note) }),
  z.object({
    kind: z.literal("todo"),
    text: z.string().trim().min(1).max(LIMITS.todo),
    ownerId: z.string().max(64),
    dueOn: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .nullable(),
  }),
]);

/** Write a note or a to-do. */
export async function POST(req: Request, ctx: Ctx) {
  const r = await load(req, ctx);
  if ("error" in r) return r.error;
  const { access } = r;
  const parsed = add.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const input = parsed.data;
  if (await tooMany(access.me.id)) return json({ error: "too_many" }, 429);
  if (input.kind === "todo" && input.dueOn && !plausibleDue(input.dueOn, access.meeting.timeZone)) {
    return json({ error: "bad_date" }, 422);
  }
  const done =
    input.kind === "note"
      ? await addNote(access, input.text)
      : await addTodo(access, { text: input.text, ownerId: input.ownerId, dueOn: input.dueOn });
  return done === "ok"
    ? answer(access.meeting.code, access.me)
    : json({ error: done }, STATUS[done]);
}

const change = z.union([
  z.object({
    plan: z.string().max(LIMITS.plan),
    day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  }),
  z.object({ todo: z.uuid(), done: z.boolean() }),
]);

/** Save the plan as the host types it, or tick a to-do. */
export async function PATCH(req: Request, ctx: Ctx) {
  const r = await load(req, ctx);
  if ("error" in r) return r.error;
  const parsed = change.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  if (await tooMany(r.access.me.id)) return json({ error: "too_many" }, 429);
  if ("plan" in parsed.data) {
    const done = await savePlan(r.access, parsed.data.day, parsed.data.plan);
    return done === "ok" ? json({ ok: true }) : json({ error: done }, STATUS[done]);
  }
  const done = await tickTodo(r.access, parsed.data.todo, parsed.data.done);
  return done === "ok"
    ? answer(r.access.meeting.code, r.access.me)
    : json({ error: done }, STATUS[done]);
}

const remove = z.object({ kind: z.enum(["note", "todo"]), id: z.uuid() });

export async function DELETE(req: Request, ctx: Ctx) {
  const r = await load(req, ctx);
  if ("error" in r) return r.error;
  const parsed = remove.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const done = await removeEntry(r.access, parsed.data.kind, parsed.data.id);
  return done === "ok"
    ? answer(r.access.meeting.code, r.access.me)
    : json({ error: done }, STATUS[done]);
}
