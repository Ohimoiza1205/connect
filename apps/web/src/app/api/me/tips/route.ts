import { z } from "zod";
import { readJson } from "@/server/body";
import { json, sameOrigin } from "@/server/calls/http";
import { closeTip } from "@/server/close-tip";
import { consume } from "@/server/rate";
import { getActiveSession } from "@/server/session";

const body = z.object({ tipId: z.string().max(60), never: z.boolean() });

/**
 * Closes a tip in a call. Next loads the whole page again when a server action is answered by a
 * newer version of the app, which would end the call and lose a recording. This never does.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const session = await getActiveSession();
  if (!session) return json({ error: "signed_out" }, 401);
  const parsed = body.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  if (!(await consume(`tips:${session.user.id}`, 60, 600))) return json({ error: "too_many" }, 429);
  await closeTip(session.user.id, parsed.data.tipId, parsed.data.never);
  return json({ ok: true });
}
