import { z } from "zod";
import { readJson } from "@/server/body";
import { json, sameOrigin } from "@/server/calls/http";
import { hangUp } from "@/server/direct-calls/service";
import { getActiveSession } from "@/server/session";

const body = z.object({ meeting: z.uuid() });

/** Either of the two people ends a direct call. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const session = await getActiveSession();
  if (!session) return json({ error: "signed_out" }, 401);
  const parsed = body.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  return (await hangUp(parsed.data.meeting, session.user.id))
    ? json({ ok: true })
    : json({ error: "not_found" }, 404);
}
