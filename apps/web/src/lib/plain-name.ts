/**
 * A name in an email to someone who may never have heard of Connect. Anyone can type a name at
 * sign-up, so nothing in it can become a link, and it cannot fill the email.
 */
export function plainName(name: string): string {
  const words = name
    .replace(/[^\p{L}\p{M}\p{N}' \u2019-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  return [...words].slice(0, 40).join("").trim() || "A child";
}
