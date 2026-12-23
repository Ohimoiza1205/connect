import { json } from "@/server/calls/http";
import { soonFor } from "@/server/home/soon";
import { getActiveSession } from "@/server/session";

/** Times and codes of what begins soon for the signed-in person (D-069). Never a title or a name. */
export async function GET() {
  const session = await getActiveSession();
  if (!session) return json({ signedOut: true }, 401);
  return json(await soonFor(session.user));
}
