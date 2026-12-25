import { json } from "@/server/calls/http";
import { PIECE_BYTES } from "@/server/replay/build";
import { readRange } from "@/server/replay/range";
import { openedLesson, soundPieces } from "@/server/replay/service";
import { getActiveSession } from "@/server/session";

/** At most this much is read from the database for one answer; the browser then asks for more. */
const AT_ONCE = 2 * PIECE_BYTES;

/** One voice of a lesson (D-096), in the parts a browser asks for, so that it can start anywhere. */
export async function GET(req: Request, ctx: { params: Promise<{ id: string; voice: string }> }) {
  const session = await getActiveSession();
  const { id, voice } = await ctx.params;
  const lesson = session && (await openedLesson(id, session.user.id));
  const v = lesson && lesson.voices.find((x) => x.id === voice && x.sizeBytes > 0);
  if (!v) return json({ error: "not_found" }, 404);
  const size = v.sizeBytes;
  const common = {
    "Content-Type": "audio/webm",
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; sandbox",
    "Cross-Origin-Resource-Policy": "same-origin",
  };
  const range = readRange(req.headers.get("range"), size);
  if (range === "bad")
    return new Response(null, {
      status: 416,
      headers: { ...common, "Content-Range": `bytes */${size}` },
    });
  const from = range === "all" ? 0 : range.from;
  const to = range === "all" ? size - 1 : Math.min(range.to, from + AT_ONCE - 1);
  let at = Math.floor(from / PIECE_BYTES);
  const last = Math.floor(to / PIECE_BYTES);
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const [piece] = at <= last ? await soundPieces(v.id, at, at) : [];
      if (!piece) return controller.close();
      const start = at * PIECE_BYTES;
      controller.enqueue(
        new Uint8Array(piece.data.subarray(Math.max(0, from - start), to + 1 - start)),
      );
      at++;
    },
  });
  return new Response(body, {
    status: range === "all" ? 200 : 206,
    headers: {
      ...common,
      "Content-Length": String(to - from + 1),
      ...(range === "all" ? {} : { "Content-Range": `bytes ${from}-${to}/${size}` }),
    },
  });
}
