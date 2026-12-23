import { ownBoards } from "@/server/boards/service";
import { json } from "@/server/calls/http";
import { getActiveSession } from "@/server/session";

/** The names of a person's own whiteboards, to bring one into a call. */
export async function GET() {
  const session = await getActiveSession();
  if (!session) return json({ error: "sign_in" }, 401);
  return json({ boards: await ownBoards(session.user.id) });
}
