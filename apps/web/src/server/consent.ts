import "server-only";
import { compareVersions, getLegalDoc } from "@/content/legal";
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

/**
 * Policies this person must accept again because they changed materially since the version
 * they accepted (PRIV-02). Their newest acceptance of each policy counts.
 */
export function outdatedPolicies(accepted: readonly { policy: string; version: string }[]) {
  return SIGNUP_POLICIES.filter((slug) => {
    const doc = getLegalDoc(slug);
    if (!doc?.reacceptFrom) return false;
    const versions = accepted.filter((a) => a.policy === slug).map((a) => a.version);
    const newest = versions.sort(compareVersions).at(-1);
    return !newest || compareVersions(newest, doc.reacceptFrom) < 0;
  });
}

export async function policiesToAccept(userId: string) {
  const accepted = await db().policyAcceptance.findMany({
    where: { userId, policy: { in: [...SIGNUP_POLICIES] } },
    select: { policy: true, version: true },
  });
  return outdatedPolicies(accepted);
}

export async function recordAcceptance(userId: string, slugs: readonly string[]) {
  await db().policyAcceptance.createMany({
    data: slugs.map((slug) => ({ userId, ...policyFingerprint(slug) })),
  });
}
