import { randomInt } from "node:crypto";

/** Letters and digits that cannot be mistaken for each other (no 0, o, 1, l or i). */
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
const PATTERN = /^[a-hjkmnp-z2-9]{7}$/;

/**
 * A class code such as "k7mq2zp": 7 characters from 31, about 34 bits. Short enough to write on
 * a board, and joining by code is rate limited, so codes cannot be guessed in practice.
 */
export function newClassCode(): string {
  return Array.from({ length: 7 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
}

export function isClassCode(value: string): boolean {
  return PATTERN.test(value);
}

/** A class code from what a person typed or pasted (a code or a join link), or null. */
export function parseClassInput(input: string): string | null {
  let value = input.trim().toLowerCase();
  const match = value.match(/\/classes\/join\/([a-z0-9]+)/);
  if (match?.[1]) value = match[1];
  value = value.replace(/[\s-]/g, "");
  return isClassCode(value) ? value : null;
}
