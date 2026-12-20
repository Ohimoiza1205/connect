/**
 * Is this client address on the admin allowlist? The list is comma-separated exact addresses or
 * IPv4 prefixes ending in a dot, such as "203.0.113." for a whole /24.
 */
export function adminIpAllowed(ip: string | null, list: string): boolean {
  if (!ip) return false;
  const value = ip.trim().replace(/^::ffff:/i, "");
  return list
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .some((entry) => (entry.endsWith(".") ? value.startsWith(entry) : value === entry));
}
