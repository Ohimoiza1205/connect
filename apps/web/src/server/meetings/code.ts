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

/**
 * Turn what a person pasted (a full link, a link without https, or a code with or without
 * dashes and spaces) into a meeting code, or null when it is not one.
 */
export function parseJoinInput(input: string): string | null {
  let value = input.trim().toLowerCase();
  const match = value.match(/\/m\/([a-z-]+)/);
  if (match?.[1]) value = match[1];
  const letters = value.replace(/[\s-]/g, "");
  if (!/^[a-z]{10}$/.test(letters)) return null;
  const code = `${letters.slice(0, 3)}-${letters.slice(3, 7)}-${letters.slice(7)}`;
  return isMeetingCode(code) ? code : null;
}
