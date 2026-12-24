import { readJson } from "@/server/body";
import { json, sameOrigin } from "@/server/calls/http";
import { takeFeedback } from "@/server/feedback/service";
import { clientIp } from "@/server/ip";
import { getActiveSession } from "@/server/session";

/** "Send feedback" (D-090). Guests in a call may too, so nobody has to be signed in. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const session = await getActiveSession();
  const result = await takeFeedback(await readJson(req), {
    userId: session?.user.id ?? null,
    ip: clientIp(req.headers),
    userAgent: req.headers.get("user-agent"),
  });
  return "error" in result ? json({ error: result.error }, result.status) : json({ ok: true });
}
