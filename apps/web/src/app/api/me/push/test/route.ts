import { z } from "zod";
import { readJson } from "@/server/body";
import { json, sameOrigin } from "@/server/calls/http";
import { alertTest } from "@/server/push/service";
import { consume } from "@/server/rate";
import { getActiveSession } from "@/server/session";

const Body = z.object({ endpoint: z.string().max(1024) });

/** Shows a test alert on this device, so people know whether it works before someone calls. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const session = await getActiveSession();
  if (!session) return json({ error: "signed_out" }, 401);
  if (!(await consume(`push-test:${session.user.id}`, 10, 3600))) {
    return json({ error: "slow_down" }, 429);
  }
  const body = Body.safeParse(await readJson(req));
  if (!body.success) return json({ error: "bad_request" }, 400);
  return (await alertTest(session, body.data.endpoint))
    ? json({ ok: true })
    : json({ error: "not_found" }, 404);
}
