import "server-only";
import { getLegalDoc } from "@/content/legal";
import { sha256 } from "./crypto";
import { db } from "./db";

/** Policies accepted when an account is created (ACC-10). */
export const SIGNUP_POLICIES = ["terms", "privacy"] as const;

export function policyFingerprint(slug: string) {
  const doc = getLegalDoc(slug);
  if (!doc) throw new Error(`Unknown policy ${slug}`);
  return {
    policy: doc.slug,
    version: doc.version,
    contentHash: sha256(JSON.stringify(doc.sections)),
  };
}

export async function recordSignupConsent(userId: string): Promise<void> {
  await db().policyAcceptance.createMany({
    data: SIGNUP_POLICIES.map((slug) => ({ userId, ...policyFingerprint(slug) })),
  });
}
