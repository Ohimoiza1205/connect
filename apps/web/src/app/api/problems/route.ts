import { readJson } from "@/server/body";
import { json, sameOrigin } from "@/server/calls/http";
import { clientIp } from "@/server/ip";
import { countProblem } from "@/server/ops/problems";
import { errorText, log } from "@/server/ops/log";

/**
 * A browser tells us that something broke in it (D-061). Anyone may, signed in or not, and the
 * answer is always the same: it says nothing about limits or about what was understood.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  try {
    await countProblem(
      await readJson(req, 1024),
      clientIp(req.headers),
      req.headers.get("user-agent"),
    );
  } catch (error) {
    log("warn", "problem_not_counted", { error: errorText(error) });
  }
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
