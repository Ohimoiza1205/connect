import { json } from "@/server/calls/http";
import { photoAnswer } from "@/server/photos/answer";
import { photoData } from "@/server/photos/service";
import { getActiveSession } from "@/server/session";

/** One profile photo, by the random address that POST /api/photos gave out (D-092). */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await getActiveSession())) return json({ error: "not_found" }, 404);
  const data = await photoData((await ctx.params).id);
  return data ? photoAnswer(data, 3600) : json({ error: "not_found" }, 404);
}
