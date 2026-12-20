/** Result of every authorization decision. Deny by default, always with a reason for logs. */
export type Decision = { allowed: true } | { allowed: false; reason: string };

export const allow: Decision = { allowed: true };
export const deny = (reason: string): Decision => ({ allowed: false, reason });

/** Account states from docs/USER_ROLES.md section 1. */
export type AccountState = "active" | "unverified" | "suspended" | "pending_deletion" | "deleted";

export type Actor =
  { kind: "guest"; displayName: string } | { kind: "user"; userId: string; state: AccountState };
