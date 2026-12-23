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

/** How many proxies of our own stand in front of the app. The shipped setup has one (Caddy). */
export function trustedProxies(): number {
  const n = Number(process.env.TRUSTED_PROXY_COUNT ?? 1);
  return Number.isInteger(n) && n >= 1 ? n : 1;
}

/**
 * The visitor's address from X-Forwarded-For. Each proxy adds the address it saw at the end, so
 * only the last `proxies` entries were written by our own servers. Anything before them was typed
 * by the visitor and is ignored: otherwise a made-up header would get round every limit and the
 * Admin address list.
 */
export function clientIp(headers: Headers, proxies = trustedProxies()): string | null {
  const chain = (headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  if (chain.length === 0) return headers.get("x-real-ip");
  return chain[Math.max(0, chain.length - proxies)] ?? null;
}
