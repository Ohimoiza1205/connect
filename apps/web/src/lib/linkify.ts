/** Splits a message into text and web links. Only http and https become links. */
export type Piece = { text: string; href?: string };

export function linkify(text: string): Piece[] {
  const out: Piece[] = [];
  let from = 0;
  for (const m of text.matchAll(/https?:\/\/[^\s<>"']+/gi)) {
    // Punctuation at the end belongs to the sentence, not to the address.
    let url = m[0].replace(/[.,!?;:]+$/, "");
    if (url.endsWith(")") && !url.includes("(")) url = url.slice(0, -1);
    if (!URL.canParse(url)) continue;
    if (m.index > from) out.push({ text: text.slice(from, m.index) });
    out.push({ text: url, href: url });
    from = m.index + url.length;
  }
  if (from < text.length) out.push({ text: text.slice(from) });
  return out;
}
