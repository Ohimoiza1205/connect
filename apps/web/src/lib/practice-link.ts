import { decodePass, encodePass, type PassStroke } from "./pass-drawing";

/*
 * A practice call made for one person (round 28): two names and a drawing inside the part of a
 * link that browsers never send. Anyone can write such a link, so names are letters only, short,
 * and the page never shows anything else from it as words.
 */
export type Practice = { to: string; from: string; strokes: PassStroke[] };

export const MAX_NAME = 30;
const NONE = [null, null, null, null] as const;

/** What can be in a name here: letters with their accents, spaces, and the marks names have. */
export function cleanName(text: string): string {
  const kept = text
    .normalize("NFC")
    // Some "letters" show nothing at all. The joiner that Persian names need comes back below.
    .replace(/(?!\u200c)\p{Default_Ignorable_Code_Point}/gu, "")
    .replace(/(?<!\p{Script=Arabic})\u200c|\u200c(?!\p{Script=Arabic}|$)/gu, "")
    .replace(/[^\p{L}\p{M}\u200c' \u2019&\u00b7\u30fb.-]/gu, "")
    // Accents can be piled up until they cover the lines above and below.
    .replace(/(\p{M}{2})\p{M}+/gu, "$1")
    .replace(/\s+/g, " ")
    .trimStart();
  // "Dr. Kim" and "J.R." are names. A web address is not.
  const dots = /\.(?!\s|$|(?<=(?:^|[\s.])\p{L}\.)\p{L}(?:[.\s]|$))/gu;
  let name = [...kept].slice(0, MAX_NAME).join("");
  while (name !== name.replace(dots, "")) name = name.replace(dots, "");
  return name;
}

/** Words that make a "name" sound like the people who run something. */
const NOT_A_NAME =
  /^(support|helpdesk|help|service|services|security|account|accounts|admin|administrator|team|official|staff|locked|suspended|verify|urgent)$/u;

/** A name that can be shown: it starts with a letter, in one alphabet, and is not our own. */
export function isName(text: string): boolean {
  if (cleanName(text) !== text || text.trim() !== text || !/^\p{L}/u.test(text)) return false;
  if (text.endsWith("\u200c")) return false;
  const latin = /\p{Script=Latin}/u.test(text);
  if (latin && /[\p{Script=Cyrillic}\p{Script=Greek}]/u.test(text)) return false;
  // Wide letters, spaces and marks do not make our name somebody else's.
  const plain = text.normalize("NFKC").toLowerCase();
  if (plain.replace(/[^\p{L}]/gu, "").includes("connect")) return false;
  const words = plain.split(/[^\p{L}\p{M}]+/u).filter(Boolean);
  return words.length <= 7 && !words.some((w) => NOT_A_NAME.test(w));
}

export function encodePractice(p: {
  to: string;
  from: string;
  strokes: readonly { points: readonly { x: number; y: number }[] }[];
}): string | null {
  const [to, from] = [cleanName(p.to).trim(), cleanName(p.from).trim()];
  const drawing = encodePass({ scene: "blank", slices: NONE, strokes: p.strokes });
  if (!isName(to) || !isName(from) || !drawing) return null;
  const names = new TextEncoder().encode(`${to}\n${from}`);
  const text = btoa(String.fromCharCode(...names));
  return `${text.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}.${drawing}`;
}

export function decodePractice(text: string): Practice | null {
  const [names, code, ...more] = text.split(".");
  if (!names || !code || more.length > 0) return null;
  if (!/^[A-Za-z0-9_-]{4,400}$/.test(names)) return null;
  let both: string;
  try {
    const bytes = Uint8Array.from(atob(names.replace(/-/g, "+").replace(/_/g, "/")), (c) =>
      c.charCodeAt(0),
    );
    both = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
  const [to, from, ...rest] = both.split("\n");
  if (!to || !from || rest.length > 0 || !isName(to) || !isName(from)) return null;
  const drawing = decodePass(code);
  if (!drawing || drawing.scene !== "blank" || drawing.strokes.length === 0) return null;
  return { to, from, strokes: drawing.strokes };
}
