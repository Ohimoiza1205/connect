import { openBoard, versionState } from "@/server/boards/service";
import { json } from "@/server/calls/http";
import { canOnBoard } from "@/server/policy";
import { getActiveSession } from "@/server/session";

/** A saved version's Yjs state, for restoring. Only people who may restore can read it. */
export async function GET(
  _req: Request,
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
  return new Response(Buffer.from(state), {
    headers: {
      "Content-Type": "application/octet-stream",
      "Cache-Control": "no-store",
      "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
    },
  });
}
