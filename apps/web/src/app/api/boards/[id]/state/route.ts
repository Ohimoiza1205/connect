import { ownDrawing } from "@/server/boards/service";
import { json } from "@/server/calls/http";
import { consume } from "@/server/rate";
import { getActiveSession } from "@/server/session";

/** What is on one of a person's own whiteboards, to put it on the board of a call as well. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await getActiveSession();
  if (!session) return json({ error: "sign_in" }, 401);
  if (!(await consume(`board-state:${session.user.id}`, 60, 600)))
    return json({ error: "slow_down" }, 429);
  const state = await ownDrawing((await ctx.params).id, session.user.id);
  if (!state) return json({ error: "not_found" }, 404);
  return new Response(Buffer.from(state), {
    headers: {
      "Content-Type": "application/octet-stream",
      "Cache-Control": "no-store",
      "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
    },
  });
}
