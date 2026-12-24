/**
 * Upload safety (FILE-02). A file is accepted only when its first bytes match one of the types
 * classes need, whatever name or type the browser claimed. Pure functions, unit tested.
 */

/** Largest single upload. Files are kept in Postgres for now (D-031). */
export const MAX_FILE_BYTES = 20 * 1024 * 1024;
/** Total uploads per person. */
export const USER_QUOTA_BYTES = 500 * 1024 * 1024;

export const ALLOWED_TEXT =
  "PDF, pictures (PNG, JPEG, GIF, WebP), Word, Excel, PowerPoint and plain text or CSV files";

/** The same list for the browser's file picker. It only helps people choose; bytes decide. */
export const ACCEPT = ".pdf,.png,.jpg,.jpeg,.gif,.webp,.docx,.xlsx,.pptx,.txt,.csv,.md";

const OFFICE: Record<string, string> = {
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};
const TEXT: Record<string, string> = {
  txt: "text/plain",
  csv: "text/csv",
  md: "text/markdown",
};

function startsWith(bytes: Uint8Array, sig: number[], offset = 0): boolean {
  if (bytes.length < offset + sig.length) return false;
  return sig.every((b, i) => bytes[offset + i] === b);
}

function ascii(s: string): number[] {
  return Array.from(s, (c) => c.charCodeAt(0));
}

function containsAscii(bytes: Uint8Array, needle: string): boolean {
  const n = ascii(needle);
  outer: for (let i = 0; i + n.length <= bytes.length; i++) {
    for (let j = 0; j < n.length; j++) if (bytes[i + j] !== n[j]) continue outer;
    return true;
  }
  return false;
}

function isUtf8Text(bytes: Uint8Array): boolean {
  if (bytes.includes(0)) return false;
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return true;
  } catch {
    return false;
  }
}

/** The file's real type from its content and extension, or null when it is not allowed. */
export function detectType(bytes: Uint8Array, name: string): string | null {
  const ext = name.toLowerCase().split(".").pop() ?? "";
  if (startsWith(bytes, ascii("%PDF-"))) return ext === "pdf" ? "application/pdf" : null;
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith(bytes, ascii("GIF87a")) || startsWith(bytes, ascii("GIF89a"))) return "image/gif";
  if (startsWith(bytes, ascii("RIFF")) && startsWith(bytes, ascii("WEBP"), 8)) return "image/webp";
  if (startsWith(bytes, [0x50, 0x4b, 0x03, 0x04])) {
    // Office files are zip archives with this entry; anything else zipped is refused.
    const mime = OFFICE[ext];
    return mime && containsAscii(bytes, "[Content_Types].xml") ? mime : null;
  }
  const text = TEXT[ext];
  if (text && bytes.length > 0 && isUtf8Text(bytes)) return text;
  return null;
}

/** Sound recorded for a voice message (D-083): WebM, Ogg or MP4, as browsers make it. */
export function detectVoice(bytes: Uint8Array): { mime: string; ext: string } | null {
  if (startsWith(bytes, [0x1a, 0x45, 0xdf, 0xa3])) return { mime: "audio/webm", ext: "webm" };
  if (startsWith(bytes, ascii("OggS"))) return { mime: "audio/ogg", ext: "ogg" };
  if (startsWith(bytes, ascii("ftyp"), 4)) return { mime: "audio/mp4", ext: "m4a" };
  return null;
}

/** A safe display name: no folders, no control characters, at most 120 characters. */
export function cleanFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "";
  const clean = base.replace(/[\u0000-\u001f\u007f"<>|*?:]/g, "").trim();
  if (!clean) return "file";
  if (clean.length <= 120) return clean;
  const dot = clean.lastIndexOf(".");
  const ext = dot > 0 && clean.length - dot <= 8 ? clean.slice(dot) : "";
  return clean.slice(0, 120 - ext.length) + ext;
}

/** Pictures can be shown in the page; everything else is downloaded. */
export function showsInline(mime: string): boolean {
  return mime.startsWith("image/");
}

/** A Content-Disposition header that works for any file name (RFC 6266 and 5987). */
export function contentDisposition(name: string, inline: boolean): string {
  const fallback = name.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return `${inline ? "inline" : "attachment"}; filename="${fallback}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}
