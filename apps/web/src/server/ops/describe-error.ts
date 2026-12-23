/** What may be kept about an error: its class and code, never its message (it can hold user text). */
export function describeError(error: unknown): { name: string; digest: string | null } {
  if (typeof error !== "object" || error === null) return { name: "Error", digest: null };
  const e = error as { name?: unknown; code?: unknown; digest?: unknown };
  const word = (v: unknown) => (typeof v === "string" && /^[\w.:-]{1,60}$/.test(v) ? v : null);
  const name = word(e.name) ?? "Error";
  const code = word(e.code);
  return { name: code ? `${name} ${code}` : name, digest: word(e.digest) };
}
