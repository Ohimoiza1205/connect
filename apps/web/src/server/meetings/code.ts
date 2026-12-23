import { randomInt } from "node:crypto";

/** Letters used in meeting codes. No "l", so a code never looks like it has a 1 or an I in it. */
const ALPHABET = "abcdefghijkmnopqrstuvwxyz";
const PATTERN = /^[a-km-z]{3}-[a-km-z]{4}-[a-km-z]{3}$/;

/**
 * A readable meeting code such as "hqx-tvwp-mrd": 10 random letters from 25, about 46 bits.
 * Long enough that links cannot be guessed (D-025), short enough to read out over the phone.
 */
export function newMeetingCode(): string {
  const letters = Array.from({ length: 10 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  return `${letters.slice(0, 3)}-${letters.slice(3, 7)}-${letters.slice(7)}`;
}

export function isMeetingCode(value: string): boolean {
  return PATTERN.test(value);
}

/** Phones put a full stop after two spaces, and people write codes down in many ways. */
const lettersOf = (value: string) => value.replace(/[\s\-\u2010-\u2015_.,;:'"]/g, "");

/** Why something typed as a code is none, in a way that helps to find the mistake. */
export function joinProblem(input: string): string {
  const letters = lettersOf(input.trim().toLowerCase());
  if (!letters) return "Type the code, or paste the link.";
  if (/^[a-z]+$/.test(letters) && letters.length >= 5 && letters.length <= 15) {
    if (letters.length !== 10)
      return `This has ${letters.length} letters. A meeting code has 10, like abc-defg-hij.`;
    if (letters.includes("l")) return "A meeting code never has the letter L. Is it an I?";
  }
  return "That does not look like a link or a code. A meeting code looks like abc-defg-hij.";
}

/**
 * Turn what a person pasted (a full link, a link without https, or a code with or without
 * dashes and spaces) into a meeting code, or null when it is not one.
 */
export function parseJoinInput(input: string): string | null {
  let value = input.trim().toLowerCase();
  const match = value.match(/\/m\/([a-z-]+)/);
  if (match?.[1]) value = match[1];
  const letters = lettersOf(value);
  if (!/^[a-z]{10}$/.test(letters)) return null;
  const code = `${letters.slice(0, 3)}-${letters.slice(3, 7)}-${letters.slice(7)}`;
  return isMeetingCode(code) ? code : null;
}
