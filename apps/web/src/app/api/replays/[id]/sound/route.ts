import { z } from "zod";
import { readBytes } from "@/server/body";
import { json, sameOrigin } from "@/server/calls/http";
import { consume } from "@/server/rate";
import { MAX_SOUND_PIECE, addSound, beat } from "@/server/replay/live";
import { getActiveSession } from "@/server/session";

const whole = z.coerce.number().int().min(0);
const query = z.object({ voice: z.uuid(), run: whole.max(20_000_000), seq: whole.max(20_000) });

/**
 * A few seconds of one voice, from the browser that keeps the lesson (D-098). Also accepted for a
 * short time after it ended, because the last piece is only finished then. Without a voice it only
 * says that the browser is still there.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const session = await getActiveSession();
  const { id } = await ctx.params;
  if (!session || !z.uuid().safeParse(id).success) return json({ error: "not_found" }, 404);
  const params = new URL(req.url).searchParams;
  if (!params.has("voice")) return json({ live: await beat(id, session.user.id) });
  const parsed = query.safeParse(Object.fromEntries(params));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  if (!(await consume(`replay-sound:${session.user.id}`, 600, 60)))
    return json({ error: "slow_down" }, 429);
  const data = await readBytes(req, MAX_SOUND_PIECE);
  if (!data || data.length === 0) return json({ error: "too_large" }, 413);
  const { voice, run, seq } = parsed.data;
  const answer = await addSound(id, session.user.id, { voiceId: voice, run, seq, data });
  return json({ answer }, { ok: 200, gone: 404, full: 413, bad: 415 }[answer]);
}
