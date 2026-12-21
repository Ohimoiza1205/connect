/**
 * Screen sharing helpers (SHARE-01, SHARE-04). Kept apart from the call screen so they can be
 * unit tested without a browser.
 */

/** LiveKit's protocol numbers for track sources (TrackSource in @livekit/protocol). */
export const SOURCE = { camera: 1, microphone: 2, screen: 3 } as const;

/**
 * Whether the server-signed media permissions allow a screen share. LiveKit treats an empty
 * source list as "everything allowed", and the server enforces the same rule.
 */
export function permissionAllowsShare(
  permissions: { canPublish?: boolean; canPublishSources?: readonly unknown[] } | undefined,
): boolean {
  return permissionAllows(permissions, "screen");
}

/** The same check for any source: the camera and microphone can be limited too (HOST-05). */
export function permissionAllows(
  permissions: { canPublish?: boolean; canPublishSources?: readonly unknown[] } | undefined,
  source: keyof typeof SOURCE,
): boolean {
  if (!permissions) return true;
  if (permissions.canPublish === false) return false;
  const sources = permissions.canPublishSources ?? [];
  return sources.length === 0 || sources.includes(SOURCE[source]);
}

/**
 * Whether this browser can share a screen. Phones and tablets cannot (their browsers have no
 * screen picker), so the button is not shown there.
 */
export function screenShareSupported(
  nav: { userAgent: string; mediaDevices?: { getDisplayMedia?: unknown } } | undefined,
): boolean {
  if (!nav?.mediaDevices?.getDisplayMedia) return false;
  return !/Android|iPhone|iPad|iPod|Mobile/i.test(nav.userAgent);
}

/** The person whose share takes the stage: the one who started most recently. */
export function currentPresenter(
  sharing: readonly string[],
  startedAt: ReadonlyMap<string, number>,
): string | null {
  let best: string | null = null;
  let bestAt = -1;
  for (const id of sharing) {
    const at = startedAt.get(id) ?? 0;
    if (at > bestAt) {
      best = id;
      bestAt = at;
    }
  }
  return best;
}
