import { z } from "zod";
import { json, sameOrigin } from "@/server/calls/http";
import { answerCall } from "@/server/direct-calls/service";
import { destinationFor, getSession } from "@/server/session";

const Body = z.object({ accept: z.boolean() });

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const session = await getSession();
  if (!session || destinationFor(session.user)) return json({ error: "forbidden" }, 403);
  const { id } = await ctx.params;
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success || !/^[0-9a-f-]{36}$/.test(id)) return json({ error: "bad_request" }, 400);
  const r = await answerCall(id, session.user.id, body.data.accept);
  if (!r) return json({ error: "This call is no longer ringing." }, 409);
  return json(r);
}
