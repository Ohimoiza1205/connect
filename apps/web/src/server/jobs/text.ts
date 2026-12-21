/** "in 10 minutes", "in 3 hours", "tomorrow". */
export function untilText(ms: number): string {
  const min = Math.max(1, Math.round(ms / 60_000));
  if (min < 60) return `in ${min} minute${min === 1 ? "" : "s"}`;
  const h = Math.round(min / 60);
  return h >= 20 ? "within a day" : `in ${h} hour${h === 1 ? "" : "s"}`;
}
