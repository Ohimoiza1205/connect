import { feedForToken } from "@/server/calendar/service";
import { clientIp } from "@/server/ip";
import { consume, networkKey } from "@/server/rate";

/**
 * Private calendar feed (CAL-03). The secret in the address is the only key, so calendar apps
 * can subscribe without signing in. Wrong addresses get a plain 404.
 */
export async function GET(req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const ip = clientIp(req.headers) ?? "local";
  if (!(await consume(`calendar-feed:${networkKey(ip)}`, 120, 3600))) {
    return new Response("Too many requests", { status: 429 });
  }
  const feed = await feedForToken(token.replace(/\.ics$/, ""));
  if (!feed) return new Response("Not found", { status: 404 });
  return new Response(feed, {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "cache-control": "private, max-age=300",
      "x-robots-tag": "noindex",
    },
  });
}
