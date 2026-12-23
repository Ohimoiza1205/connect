import { readJson } from "@/server/body";
import { json, sameOrigin } from "@/server/calls/http";
import { consume } from "@/server/rate";
import { cleanQuery } from "@/server/search/rank";
import { searchFor } from "@/server/search/service";
import { getActiveSession } from "@/server/session";

/** Search across a person's own things. A POST, so the words never end up in a web address or log. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const session = await getActiveSession();
  if (!session) return json({ error: "forbidden" }, 403);
  const body = (await readJson(req)) as { q?: unknown; person?: unknown } | null;
  const q = cleanQuery(body?.q);
  if (!q) return json({ error: "bad_request" }, 400);
  // "call maya": the part of it that is a name.
  const person = cleanQuery(body?.person) ?? q;
  if (!(await consume(`search:${session.user.id}`, 120, 600))) {
    return json({ error: "too_many" }, 429);
  }
  return json({ hits: await searchFor(session.user, q, person) });
}
