/** The best file format this browser can record. */
export function pickMimeType(isSupported: (t: string) => boolean): string {
  const options = [
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm",
    "video/mp4",
  ];
  return options.find((t) => isSupported(t)) ?? "";
}

/** "Connect recording 2026-12-21 1004.webm" */
export function recordingFileName(title: string, at: Date, ext: string): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const stamp = `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())} ${pad(at.getHours())}${pad(at.getMinutes())}`;
  const safe =
    title
      .replace(/[^\p{L}\p{N} '_-]+/gu, "")
      .trim()
      .slice(0, 60) || "Connect meeting";
  return `${safe} ${stamp}.${ext}`;
}

/** Save a file to the person's computer through the browser's download. */
export function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
