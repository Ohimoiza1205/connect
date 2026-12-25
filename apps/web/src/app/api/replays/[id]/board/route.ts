import { json } from "@/server/calls/http";
import { boardData, openedLesson } from "@/server/replay/service";
import { getActiveSession } from "@/server/session";

/** The history of the whiteboard (D-095), packed as it is stored. Only for people of the lesson. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await getActiveSession();
  const lesson = session && (await openedLesson((await ctx.params).id, session.user.id));
  if (!lesson) return json({ error: "not_found" }, 404);
  const data = await boardData(lesson.id);
  return new Response(new Uint8Array(data), {
    headers: {
      // Unpacked by the page itself: as a Content-Encoding, the server would pack it once more.
      "Content-Type": "application/gzip",
      "Content-Length": String(data.length),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
      "Cross-Origin-Resource-Policy": "same-origin",
    },
  });
}
