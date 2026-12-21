/**
 * Policy documents. Every policy is a draft until a qualified lawyer approves it (CLAUDE.md rule 6,
 * WEB-01). A document may only set `reviewed: true` with the reviewer's approval recorded in
 * docs/DECISIONS.md.
 */
export type LegalBlock = string | { list: string[] };

export type LegalSection = {
  id: string;
  heading: string;
  blocks: LegalBlock[];
};

export type LegalDoc = {
  slug: string;
  title: string;
  /** One-line plain summary shown under the title. */
  summary: string;
  version: string;
  /** ISO date the policy takes effect, or null while it is a draft not yet in effect. */
  effective: string | null;
  updated: string;
  reviewed: boolean;
  /**
   * Policies people accept (terms, privacy): anyone who accepted a version older than this is
   * asked to accept again (material change, PRIV-02). Leave it at an older version for small
   * fixes that need no new agreement.
   */
  reacceptFrom?: string;
  /** What changed in this version, in plain words, shown when people are asked to accept again. */
  changes?: string[];
  sections: LegalSection[];
};

export const WHO_WE_ARE =
  'Connect is not yet a registered company. Until it is, "Connect", "we" and "us" mean the person who runs the Connect project. This section will name the legal entity once it exists.';

/** Compare policy versions such as "0.12 (draft)" and "0.9": negative when a is older. */
export function compareVersions(a: string, b: string): number {
  const parts = (v: string) => (v.match(/\d+(\.\d+)*/)?.[0] ?? "0").split(".").map(Number);
  const pa = parts(a);
  const pb = parts(b);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}
