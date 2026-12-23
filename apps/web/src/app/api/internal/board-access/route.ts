import { z } from "zod";
import { collabEnv } from "@/lib/env";
import { boardAccessNow } from "@/server/boards/service";
import { verifyInternalBody } from "@/server/boards/token";
import { readBytes } from "@/server/body";
import { json } from "@/server/calls/http";

const MAX_CHECKS = 500;
const body = z.object({
  checks: z.array(z.object({ b: z.string().max(64), s: z.string().max(80) })).max(MAX_CHECKS),
});

/**
 * The whiteboard sync server asks, once a minute, whether the people it has connected may still
 * be there (SEC-11). Signed with COLLAB_SECRET over the exact body; anyone else is told it does
 * not exist.
 */
export async function POST(req: Request) {
  const env = collabEnv();
  const raw = env ? await readBytes(req, 128 * 1024) : null;
  if (!env || !raw) return json({ error: "not_found" }, 404);
  const text = new TextDecoder().decode(raw);
  const ok = verifyInternalBody(
    "/api/internal/board-access",
    text,
    req.headers.get("x-connect-ts") ?? "",
    req.headers.get("x-connect-mac") ?? "",
    env.secret,
    Math.floor(Date.now() / 1000),
  );
  if (!ok) return json({ error: "not_found" }, 404);
  const parsed = body.safeParse(JSON.parse(text));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const access: string[] = [];
  for (const c of parsed.data.checks) access.push(await boardAccessNow(c.b, c.s));
  return json({ access });
}
