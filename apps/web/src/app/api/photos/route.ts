import { z } from "zod";
import { readJson } from "@/server/body";
import { json, sameOrigin } from "@/server/calls/http";
import { photosFor } from "@/server/photos/service";
import { getActiveSession } from "@/server/session";

const body = z.object({ ids: z.array(z.string().max(254)).max(100) });

/** Which of these people have a photo that this person may see (D-092). */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const session = await getActiveSession();
  if (!session) return json({ error: "not_found" }, 404);
  const parsed = body.safeParse(await readJson(req, 32 * 1024));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  return json({ photos: await photosFor(session.user.id, parsed.data.ids) });
}
