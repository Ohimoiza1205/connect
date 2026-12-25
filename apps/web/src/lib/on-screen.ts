/**
 * What an IntersectionObserver says now. A slow device hands over several moments at once, oldest
 * first: reading only the first would leave a film standing still that is in full view.
 */
export function onScreen(entries: readonly { isIntersecting: boolean }[]): boolean {
  return entries.at(-1)?.isIntersecting ?? false;
}
