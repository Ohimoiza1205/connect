/**
 * Who may message or call whom (COM-03, COM-05, MEET-09), as a pure function. People who share
 * an active class may always reach each other. Adults may also reach other adults by email
 * address (work use). Anyone under 18 is reachable only through a shared class.
 */
export type ContactFacts = {
  self: boolean;
  blockedEitherWay: boolean;
  otherActive: boolean;
  shareClass: boolean;
  bothAdults: boolean;
};

export type ContactDecision = { ok: true } | { ok: false; reason: string };

export function mayContact(f: ContactFacts): ContactDecision {
  if (f.self) return { ok: false, reason: "You cannot message yourself." };
  if (!f.otherActive) return { ok: false, reason: "This person cannot be reached." };
  if (f.blockedEitherWay) return { ok: false, reason: "You cannot message this person." };
  if (f.shareClass || f.bothAdults) return { ok: true };
  return { ok: false, reason: "You can message people from your classes." };
}

/** Both user ids sorted and joined, so a pair has exactly one conversation. */
export function pairKey(a: string, b: string): string {
  return [a, b].sort().join(":");
}

export const REPORT_REASONS = {
  harassment: "Bullying or harassment",
  spam: "Spam or scams",
  inappropriate: "Inappropriate content",
  safety: "I am worried about someone's safety",
  other: "Something else",
} as const;

export type ReportReason = keyof typeof REPORT_REASONS;
