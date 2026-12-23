import { drawBoard, svgHeaders } from "@/server/boards/draw";
import { openBoard, versionState } from "@/server/boards/service";
import { json } from "@/server/calls/http";
import { canOnBoard } from "@/server/policy";
import { consume } from "@/server/rate";
import { getActiveSession } from "@/server/session";

/** A picture of a version is drawn from no more than this. */
const MAX_PICTURE = 15 * 1024 * 1024;

/**
 * A saved version's Yjs state, for restoring, or with `?picture` what it looked like. Only people
 * who may restore can read it.
 */
export async function GET(
  req: Request,
  ctx: { params: Promise<{ id: string; versionId: string }> },
) {
  const session = await getActiveSession();
  if (!session) return json({ error: "sign_in" }, 401);
  const { id, versionId } = await ctx.params;
  const opened = await openBoard(id, session.user);
  if (!opened) return json({ error: "not_found" }, 404);
  const ctxRole = {
    role: opened.role,
    viewersCanExport: opened.board.viewersCanExport,
    locked: opened.locked,
  };
  if (!canOnBoard(ctxRole, "restore_version").allowed) return json({ error: "view_only" }, 403);
  const state = await versionState(id, versionId);
  if (!state) return json({ error: "not_found" }, 404);
  if (new URL(req.url).searchParams.has("picture")) {
    if (state.length > MAX_PICTURE) return json({ error: "no_picture" }, 404);
    if (!(await consume(`picture-full:${session.user.id}`, 200, 600)))
      return json({ error: "too_many" }, 429);
    const svg = await drawBoard(state, true);
    if (!svg) return json({ error: "empty" }, 404);
    return new Response(svg, { headers: svgHeaders("no-store") });
  }
  return new Response(Buffer.from(state), {
    headers: {
      "Content-Type": "application/octet-stream",
      "Cache-Control": "no-store",
      "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
    },
  });
}
