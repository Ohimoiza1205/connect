/**
 * Email addresses out of a pasted list: one on each line, with commas, or copied from a mail
 * program as "Lee, Anna" <anna@example.org>. What is left over is returned as it is, so the caller
 * can say what was wrong with it.
 */
export function splitAddresses(text: string): string[] {
  return text
    .replace(/(?:"[^"\n]*"|[^,;<\n"]*)\s*<([^<>\s]+)>/g, " $1 ")
    .split(/[\s,;]+/)
    .map((word) => word.replace(/^[("'<]+|[)"'>.:]+$/g, ""))
    .filter(Boolean);
}
