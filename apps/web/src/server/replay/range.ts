/** The part of a file a browser asks for: "bytes=0-", "bytes=100-199" or "bytes=-500". */
export function readRange(
  header: string | null,
  size: number,
): { from: number; to: number } | "all" | "bad" {
  if (!header) return "all";
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  // Several parts at once: the whole file is an allowed answer.
  if (!m || (!m[1] && !m[2])) return "all";
  if (!m[1]) {
    const last = Math.min(size, Number(m[2]));
    return last > 0 ? { from: size - last, to: size - 1 } : "bad";
  }
  const from = Number(m[1]);
  const to = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  return from <= to && from < size ? { from, to } : "bad";
}
