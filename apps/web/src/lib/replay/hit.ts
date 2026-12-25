import type { ReplayElement } from "./timeline";

/** How far a point is from a line between two others. */
function away(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const [dx, dy] = [bx - ax, by - ay];
  const length = dx * dx + dy * dy;
  const at =
    length === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / length));
  return Math.hypot(px - (ax + at * dx), py - (ay + at * dy));
}

/**
 * What was pressed on the whiteboard: the topmost line, shape or text under this point. Pages and
 * slides lie under everything, so they count only where nothing was drawn on them.
 */
export function elementUnder(
  elements: readonly ReplayElement[],
  x: number,
  y: number,
  slack: number,
): ReplayElement | null {
  let page: ReplayElement | null = null;
  for (const e of elements.toReversed()) {
    // Turn the point back instead of the shape.
    const angle = typeof e.angle === "number" ? -e.angle : 0;
    const [cx, cy] = [e.x + e.width / 2, e.y + e.height / 2];
    const px = cx + (x - cx) * Math.cos(angle) - (y - cy) * Math.sin(angle);
    const py = cy + (x - cx) * Math.sin(angle) + (y - cy) * Math.cos(angle);
    const points = Array.isArray(e.points) ? (e.points as [number, number][]) : null;
    if (points && points.length > 0) {
      for (let i = 0; i < points.length; i++) {
        const a = points[Math.max(0, i - 1)]!;
        const b = points[i]!;
        if (away(px, py, e.x + a[0], e.y + a[1], e.x + b[0], e.y + b[1]) <= slack) return e;
      }
      continue;
    }
    const inside =
      px >= Math.min(e.x, e.x + e.width) - slack &&
      px <= Math.max(e.x, e.x + e.width) + slack &&
      py >= Math.min(e.y, e.y + e.height) - slack &&
      py <= Math.max(e.y, e.y + e.height) + slack;
    if (!inside) continue;
    if (e.type === "frame" || (e.type === "image" && e.locked)) page ??= e;
    else return e;
  }
  return page;
}
