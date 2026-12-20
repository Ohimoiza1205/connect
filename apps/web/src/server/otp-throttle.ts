/**
 * Resend limits for sign-in codes (SEC-07): at least 30 seconds apart and at most 5 per hour for
 * each email address. Pure decision logic; storage lives in auth.ts.
 */
export const RESEND_GAP_MS = 30_000;
export const MAX_PER_HOUR = 5;

export function mayResend(previousSends: Date[], now: Date): boolean {
  const hourAgo = now.getTime() - 60 * 60 * 1000;
  const recent = previousSends.filter((d) => d.getTime() > hourAgo);
  if (recent.length >= MAX_PER_HOUR) return false;
  const latest = Math.max(0, ...recent.map((d) => d.getTime()));
  return now.getTime() - latest >= RESEND_GAP_MS;
}
