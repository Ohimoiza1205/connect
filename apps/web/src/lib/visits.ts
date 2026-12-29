import { footerNav, mainNav } from "./site";

/** Every public page, taken from the site's own navigation so it cannot fall behind. */
export const publicPages: string[] = [
  ...new Set(
    ["/", ...[...mainNav, ...footerNav.flatMap((g) => g.links)].map((l) => l.href)].map(
      (p) => p.split("#")[0]!,
    ),
  ),
];

/**
 * What may be counted (D-103): the public pages and the two sign-in screens. Everything else has
 * private words in its address (a meeting code, a board, an invitation), so it is not on this list
 * and is never sent.
 */
const counted = new Set([...publicPages, "/sign-in", "/sign-up"]);

/** The address that may be sent for a visit, without anything after the page, or null for none. */
export function countedUrl(url: string): string | null {
  if (!URL.canParse(url)) return null;
  const { origin, pathname } = new URL(url);
  return counted.has(pathname) ? origin + pathname : null;
}

/** Whether this browser asks not to be measured (Global Privacy Control or Do Not Track). */
export function asksNotToBeCounted(n: object): boolean {
  const { globalPrivacyControl, doNotTrack } = n as {
    globalPrivacyControl?: boolean;
    doNotTrack?: string | null;
  };
  return globalPrivacyControl === true || doNotTrack === "1";
}
