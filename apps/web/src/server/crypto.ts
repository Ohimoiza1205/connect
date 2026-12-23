import { createHash, randomBytes } from "node:crypto";

/** SHA-256 as hex. Used to store tokens and email addresses where only matching is needed. */
export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/** A URL-safe random token with 256 bits of entropy. */
export function randomToken(): string {
  return randomBytes(32).toString("base64url");
}

/**
 * Whether two addresses surely reach the same person: "ana+mum@..." is ana's own mailbox, and Gmail
 * ignores dots. A second mailbox cannot be told apart. This is a speed bump, not proof (D-063).
 */
export function sameMailbox(a: string, b: string): boolean {
  const plain = (email: string) => {
    const [name = "", domain = ""] = normaliseEmail(email).split("@");
    const own = name.split("+")[0]!;
    const gmail = domain === "gmail.com" || domain === "googlemail.com";
    return gmail ? `${own.replaceAll(".", "")}@gmail.com` : `${own}@${domain}`;
  };
  return plain(a) === plain(b);
}

/** The same inbox however Gmail's dots are written. "+" stays apart: many people can share those. */
export function withoutDots(email: string): string {
  const [name = "", domain = ""] = normaliseEmail(email).split("@");
  const gmail = domain === "gmail.com" || domain === "googlemail.com";
  return gmail ? `${name.replaceAll(".", "")}@gmail.com` : `${name}@${domain}`;
}

/** Normalise an email address for comparison and hashing. */
export function normaliseEmail(email: string): string {
  return email.trim().toLowerCase();
}
