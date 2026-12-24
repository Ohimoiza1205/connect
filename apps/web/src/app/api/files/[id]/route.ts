import { json } from "@/server/calls/http";
import { contentDisposition, showsInline } from "@/server/classes/files";
import { fileForMember } from "@/server/classes/service";
import { getActiveSession } from "@/server/session";

/**
 * Download a class file. Only active members of its class get it; everyone else gets "not
 * found". Files are sent with their checked type, as downloads (pictures inline), never sniffed,
 * and with a policy that stops anything in them from running.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await getActiveSession();
  if (!session) return json({ error: "not_found" }, 404);
  const { id } = await ctx.params;
  const file = await fileForMember(id, session.user.id);
  if (!file?.blob) return json({ error: "not_found" }, 404);
  if (file.scan === "infected") {
    return new Response("This file has a virus in it, so it cannot be opened.", {
      status: 410,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "private, no-store",
      },
    });
  }
  const inline = showsInline(file.mime);
  return new Response(new Uint8Array(file.blob.data), {
    headers: {
      "Content-Type": file.mime,
      "Content-Length": String(file.blob.data.length),
      "Content-Disposition": contentDisposition(file.name, inline),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; sandbox",
      "Cross-Origin-Resource-Policy": "same-origin",
    },
  });
}
