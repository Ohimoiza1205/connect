import { audit } from "@/server/audit";
import {
  MAX_BOARD_BYTES,
  openBoard,
  saveVersion,
  validBoardState,
  versionsFull,
} from "@/server/boards/service";
import { readBytes } from "@/server/body";
import { json, sameOrigin } from "@/server/calls/http";
import { canOnBoard } from "@/server/policy";
import { consume } from "@/server/rate";
import { getActiveSession } from "@/server/session";

/**
 * Save version, or the safety copy taken before a restore. The browser sends its current board
 * as a Yjs update; it is checked before it is stored. Editors could change the board anyway.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const session = await getActiveSession();
  if (!session) return json({ error: "sign_in" }, 401);
  const { id } = await ctx.params;
  const opened = await openBoard(id, session.user);
  if (!opened) return json({ error: "not_found" }, 404);
  if (
    !canOnBoard({ role: opened.role, viewersCanExport: true, locked: opened.locked }, "draw")
      .allowed
  ) {
    return json({ error: "view_only" }, 403);
  }
  const url = new URL(req.url);
  const kind = url.searchParams.get("kind") === "before_restore" ? "before_restore" : "manual";
  if (!(await consume(`board-version:${session.user.id}`, 60, 3600))) {
    return json({ error: "too_many" }, 429);
  }
  // Not the copy before a restore: without that, the drawing they have now would be gone.
  if (kind === "manual" && (await versionsFull(id))) return json({ error: "full" }, 409);
  const state = await readBytes(req, MAX_BOARD_BYTES);
  if (!state) return json({ error: "too_large" }, 413);
  if (!validBoardState(state)) return json({ error: "bad_state" }, 400);
  const version = await saveVersion({
    boardId: id,
    userId: session.user.id,
    state,
    kind,
    label: url.searchParams.get("label"),
  });
  if (kind === "before_restore") {
    await audit("board_version_restored", { actorId: session.user.id, targetId: id });
  }
  return json({ id: version.id, createdAt: version.createdAt, dropped: version.dropped });
}
