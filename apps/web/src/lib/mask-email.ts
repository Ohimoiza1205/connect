/** "maria@example.com" becomes "m****@example.com": enough to recognise it, no use to anyone else. */
export function maskEmail(email: string) {
  const [local = "", domain = ""] = email.split("@");
  return `${local.slice(0, 1)}${"*".repeat(Math.max(1, local.length - 1))}@${domain}`;
}
