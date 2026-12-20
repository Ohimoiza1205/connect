/**
 * Shorten an IP address before storing it (PRIV-12): keep the network part, drop the device part.
 * IPv4 keeps 3 of 4 parts (a.b.c.0). IPv6 keeps the first 3 groups (/48).
 */
export function truncateIp(ip: string | null | undefined): string | null {
  if (!ip) return null;
  const value = ip.trim().replace(/^::ffff:/i, "");
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(value)) {
    return `${value.split(".").slice(0, 3).join(".")}.0`;
  }
  if (value.includes(":")) {
    const groups = value.split("::")[0]?.split(":").filter(Boolean) ?? [];
    return `${groups.slice(0, 3).join(":")}::`;
  }
  return null;
}

/** The client IP from standard proxy headers, first hop only. */
export function clientIp(headers: Headers): string | null {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() ?? null;
  return headers.get("x-real-ip");
}
