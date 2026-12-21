import { acceptableUsePolicy } from "./acceptable-use";
import { communityGuidelines } from "./community-guidelines";
import { cookiePolicy } from "./cookies";
import { privacyPolicy } from "./privacy";
import { termsOfService } from "./terms";
import type { LegalDoc } from "./types";

export type { LegalBlock, LegalDoc, LegalSection } from "./types";
export { compareVersions } from "./types";

export const legalDocs: LegalDoc[] = [
  privacyPolicy,
  termsOfService,
  acceptableUsePolicy,
  cookiePolicy,
  communityGuidelines,
];

export function getLegalDoc(slug: string): LegalDoc | undefined {
  return legalDocs.find((doc) => doc.slug === slug);
}
