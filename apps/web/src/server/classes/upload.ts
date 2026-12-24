import "server-only";
import { audit } from "../audit";
import { readBytes } from "../body";
import { json } from "../calls/http";
import {
  ALLOWED_TEXT,
  MAX_FILE_BYTES,
  USER_QUOTA_BYTES,
  cleanFileName,
  detectType,
  detectVoice,
} from "./files";
import { consume } from "../rate";
import { scanUpload, type ScanState } from "../scan/service";
import { clip, usedBytes } from "./service";

export type CheckedUpload = {
  name: string;
  mime: string;
  bytes: Uint8Array;
  title: string | null;
  /** The other fields of the form. */
  form: FormData;
  scan: ScanState;
};

/** Files one person can be sending at the same moment. Each is held in memory until it is stored. */
const AT_ONCE = 4;
const sending = new Map<string, number>();

/** The answer when a file does not fit in what is left of someone's space. */
export const noSpace = () =>
  json(
    { error: "You have used all your file space (500 MB). Remove old files to add new ones." },
    413,
  );

/** Takes in one uploaded file, checks it, and hands it to `keep`, which stores it and answers. */
export async function receiveUpload(
  req: Request,
  userId: string,
  classId: string,
  keep: (file: CheckedUpload) => Promise<Response>,
  kind: "file" | "voice" = "file",
): Promise<Response> {
  const now = sending.get(userId) ?? 0;
  if (now >= AT_ONCE) {
    return json({ error: "Your other files are still being added. Try this one again soon." }, 429);
  }
  sending.set(userId, now + 1);
  try {
    const up = await readUpload(req, userId, classId, kind);
    return up instanceof Response ? up : await keep(up);
  } finally {
    const left = (sending.get(userId) ?? 1) - 1;
    if (left > 0) sending.set(userId, left);
    else sending.delete(userId);
  }
}

const MB = MAX_FILE_BYTES / 1024 / 1024;

/**
 * Reads one uploaded file from a multipart request and applies the upload rules (FILE-02):
 * size, the person's quota, a type read from the file's own bytes, and a virus scan (D-080).
 * Returns the file, or a JSON error response to send back.
 */
async function readUpload(
  req: Request,
  userId: string,
  classId: string,
  kind: "file" | "voice",
): Promise<CheckedUpload | Response> {
  if (!(await consume(`upload:${userId}`, 200, 3600))) {
    return json({ error: "You are adding many files. Please wait a while." }, 429);
  }
  // Read with a hard stop first: a request can leave out its length and never end.
  const raw = await readBytes(req, MAX_FILE_BYTES + 64 * 1024);
  if (!raw) return json({ error: `Files can be up to ${MB} MB.` }, 413);
  const form = await new Response(raw as Uint8Array<ArrayBuffer>, {
    headers: { "content-type": req.headers.get("content-type") ?? "" },
  })
    .formData()
    .catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File) || file.size === 0) return json({ error: "Choose a file." }, 400);
  if (file.size > MAX_FILE_BYTES) return json({ error: `Files can be up to ${MB} MB.` }, 413);
  if ((await usedBytes(userId)) + file.size > USER_QUOTA_BYTES) {
    return noSpace();
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const voice = kind === "voice" ? detectVoice(bytes) : null;
  const name = voice ? `Voice message.${voice.ext}` : cleanFileName(file.name);
  const mime = kind === "voice" ? voice?.mime : detectType(bytes, name);
  if (!mime) {
    await audit("file_rejected", { actorId: userId, targetId: classId });
    if (kind === "voice") return json({ error: "This recording can't be sent." }, 415);
    return json({ error: `This kind of file can't be added. You can add ${ALLOWED_TEXT}.` }, 415);
  }
  const found = await scanUpload(bytes);
  if (found.state === "unavailable") {
    return json(
      { error: "Files can't be checked for viruses right now. Try again in a few minutes." },
      503,
    );
  }
  if (found.state === "infected") {
    await audit("file_rejected", {
      actorId: userId,
      targetId: classId,
      meta: { virus: found.virus },
    });
    return json({ error: "This file was not added: the virus scan found something in it." }, 422);
  }
  if (found.state === "too_complex") {
    return json(
      { error: "This file is too complex to check for viruses. Try saving it as a PDF." },
      422,
    );
  }
  const rawTitle = form?.get("title");
  return {
    name,
    mime,
    bytes,
    form: form!,
    title: typeof rawTitle === "string" ? clip(rawTitle, 200) : null,
    scan: found.state === "clean" ? "clean" : "not_scanned",
  };
}
