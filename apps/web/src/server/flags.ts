import { createHash } from "node:crypto";

export type FlagRule = { enabled: boolean; percentage: number; userIds: string[] };

/** Flag keys: lowercase words joined by dots, dashes or underscores, such as "meet.beta". */
export const FLAG_KEY = /^[a-z][a-z0-9]*([._-][a-z0-9]+)*$/;

/** A stable bucket from 0 to 99 for a person and flag, so rollouts do not flicker. */
export function bucket(flagKey: string, userId: string): number {
  return createHash("sha256").update(`${flagKey}:${userId}`).digest().readUInt32BE(0) % 100;
}

/**
 * Is a flag on for this person? Off when the flag is disabled. Listed people always get it; others
 * get it when their bucket falls under the rollout percentage.
 */
export function flagOn(flagKey: string, rule: FlagRule | null, userId?: string | null): boolean {
  if (!rule || !rule.enabled) return false;
  if (rule.percentage >= 100) return true;
  if (!userId) return false;
  if (rule.userIds.includes(userId)) return true;
  return bucket(flagKey, userId) < rule.percentage;
}
