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
  sections: LegalSection[];
};

export const WHO_WE_ARE =
  'Connect is not yet a registered company. Until it is, "Connect", "we" and "us" mean the person who runs the Connect project. This section will name the legal entity once it exists.';
