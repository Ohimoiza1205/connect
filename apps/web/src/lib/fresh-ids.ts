type Ref = { id: string } & Record<string, unknown>;
type Bound = { elementId: string } | null | undefined;
type Piece = {
  id: string;
  groupIds?: readonly string[];
  containerId?: string | null;
  frameId?: string | null;
  boundElements?: readonly Ref[] | null;
  startBinding?: Bound;
  endBinding?: Bound;
};

/**
 * The same drawing with names of its own, so that two copies of one worksheet can be on one
 * whiteboard. What belongs together (a label in its box, an arrow at its end) still does.
 */
export function withFreshIds<T extends object>(
  elements: readonly T[],
  fresh: () => string = () => crypto.randomUUID(),
): T[] {
  const pieces = elements as readonly (T & Piece)[];
  const names = new Map(pieces.map((e) => [e.id, fresh()] as const));
  const groups = new Map<string, string>();
  const group = (id: string) => {
    if (!groups.has(id)) groups.set(id, fresh());
    return groups.get(id)!;
  };
  const end = (b: Bound) =>
    b && names.has(b.elementId) ? { ...b, elementId: names.get(b.elementId)! } : null;
  return pieces.map((e) => ({
    ...e,
    id: names.get(e.id)!,
    ...(e.groupIds ? { groupIds: e.groupIds.map(group) } : {}),
    ...(e.containerId ? { containerId: names.get(e.containerId) ?? null } : {}),
    ...(e.frameId ? { frameId: names.get(e.frameId) ?? null } : {}),
    ...(e.boundElements
      ? {
          boundElements: e.boundElements
            .filter((b) => names.has(b.id))
            .map((b) => ({ ...b, id: names.get(b.id)! })),
        }
      : {}),
    ...(e.startBinding ? { startBinding: end(e.startBinding) } : {}),
    ...(e.endBinding ? { endBinding: end(e.endBinding) } : {}),
  }));
}
