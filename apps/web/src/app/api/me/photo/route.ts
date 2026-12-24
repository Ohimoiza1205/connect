import { audit } from "@/server/audit";
import { json, sameOrigin } from "@/server/calls/http";
import { receiveUpload } from "@/server/classes/upload";
import { makePhoto } from "@/server/photos/make";
import { dropPhoto, keepPhoto } from "@/server/photos/service";
import { consume } from "@/server/rate";
import { getActiveSession } from "@/server/session";

const NOT_ALLOWED = "You cannot add a photo.";

/** Add or change one's own photo (D-092). Under 18 there are none. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const session = await getActiveSession();
  if (!session) return json({ error: "Please sign in again." }, 401);
  const { user } = session;
  if (user.isMinor) return json({ error: NOT_ALLOWED }, 403);
  if (!(await consume(`photo:${user.id}`, 20, 3600))) {
    return json({ error: "You changed your photo many times. Please wait an hour." }, 429);
  }
  return receiveUpload(req, user.id, user.id, async (file) => {
    const made = await makePhoto(file.bytes, file.mime);
    if (!made) return json({ error: "This picture cannot be used. Try a JPG or PNG." }, 415);
    const id = await keepPhoto(user.id, made);
    if (!id) return json({ error: NOT_ALLOWED }, 403);
    await audit("photo_added", { actorId: user.id, headers: req.headers });
    return json({ id });
  });
}

export async function DELETE(req: Request) {
  if (!sameOrigin(req)) return json({ error: "bad_origin" }, 403);
  const session = await getActiveSession();
  if (!session) return json({ error: "Please sign in again." }, 401);
  if (await dropPhoto(session.user.id)) {
    await audit("photo_removed", { actorId: session.user.id, headers: req.headers });
  }
  return json({ ok: true });
}
