import { headers } from "next/headers";
import { audit } from "@/server/audit";
import { json, sameOrigin } from "@/server/calls/http";
import {
  ALLOWED_TEXT,
  MAX_FILE_BYTES,
  USER_QUOTA_BYTES,
  cleanFileName,
  detectType,
} from "@/server/classes/files";
import { addFileMaterial, classFor, clip, usedBytes } from "@/server/classes/service";
import { destinationFor, getSession } from "@/server/session";

/**
 * Upload a file as classwork (CLS-05, FILE-02). Teachers only, checked on the server. The type
 * is read from the file's bytes; size and each person's total are limited.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const session = await getSession();
  if (!session || destinationFor(session.user)) return json({ error: "forbidden" }, 403);
  const { id } = await ctx.params;
  const view = await classFor(id, session.user.id, "add_material");
  if (!view) return json({ error: "Not found." }, 404);

  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > MAX_FILE_BYTES + 64 * 1024) {
    return json({ error: `Files can be up to ${MAX_FILE_BYTES / 1024 / 1024} MB.` }, 413);
  }
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File) || file.size === 0) return json({ error: "Choose a file." }, 400);
  if (file.size > MAX_FILE_BYTES) {
    return json({ error: `Files can be up to ${MAX_FILE_BYTES / 1024 / 1024} MB.` }, 413);
  }
  if ((await usedBytes(session.user.id)) + file.size > USER_QUOTA_BYTES) {
    return json(
      { error: "You have used all your file space (500 MB). Remove old files to add new ones." },
      413,
    );
  }
  const name = cleanFileName(file.name);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = detectType(bytes, name);
  if (!mime) {
    await audit("file_rejected", { actorId: session.user.id, targetId: id });
    return json({ error: `This kind of file can't be added. You can add ${ALLOWED_TEXT}.` }, 415);
  }
  const title =
    typeof form?.get("title") === "string" ? clip(form.get("title") as string, 200) : null;
  await addFileMaterial(id, session.user.id, { title, description: null }, { name, mime, bytes });
  await audit("file_uploaded", {
    actorId: session.user.id,
    targetId: id,
    headers: await headers(),
    meta: { bytes: bytes.length, mime },
  });
  return json({ ok: true });
}
