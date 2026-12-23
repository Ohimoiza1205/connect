/**
 * Email addresses out of a pasted list: one on each line, with commas, or copied from a mail
 * program as "Lee, Anna" <anna@example.org>. What is left over is returned as it is, so the caller
 * can say what was wrong with it.
 */
export function splitAddresses(text: string): string[] {
  return text
    .replace(/"[^"@\n]*"/g, " ")
    .split(/[,;\n]/)
    .flatMap((piece) => {
      const words = piece.replace(/<([^<>\s]+)>/g, " $1 ").split(/\s+/);
      // With an address in brackets, the words around it are a name.
      return /<[^<>\s]+@[^<>\s]+>/.test(piece) ? words.filter((w) => w.includes("@")) : words;
    })
    .map((word) => word.replace(/^[("'<]+/, "").replace(/[)"'>.:]{1,5}$/, ""))
    .filter(Boolean);
}
