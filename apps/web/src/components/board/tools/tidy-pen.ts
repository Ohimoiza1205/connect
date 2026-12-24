"use client";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { tidyShape } from "@/lib/board/tidy";
import { add, make, type Skeleton } from "./scene";

/** Looks at the stroke that was just drawn, and puts the shape that was meant in its place. */
export function tidyLast(api: ExcalidrawImperativeAPI) {
  const last = api
    .getSceneElements()
    .filter((e) => e.type === "freedraw" && Date.now() - e.updated < 1500)
    .reduce<ExcalidrawElement | null>((a, b) => (a && a.updated > b.updated ? a : b), null);
  // A highlighter marks something: it stays as it is.
  if (last?.type !== "freedraw" || last.opacity < 60) return;
  const shape = tidyShape(last.points.map((p) => [p[0], p[1]] as const));
  if (!shape) return;
  const look = {
    strokeColor: last.strokeColor,
    // A pen draws thicker than a line of the same number.
    strokeWidth: last.strokeWidth * 2,
    roughness: 0,
    backgroundColor: "transparent",
  };
  let plan: Skeleton;
  if (shape.type === "line" || shape.type === "triangle") {
    const p = shape.type === "line" ? shape.points : [...shape.points, shape.points[0]];
    const [x, y] = p[0]!;
    plan = {
      type: "line",
      x: last.x + x,
      y: last.y + y,
      points: p.map((q) => [q[0] - x, q[1] - y]),
      ...look,
    } as unknown as Skeleton;
  } else {
    plan = {
      type: shape.type,
      x: last.x + shape.x,
      y: last.y + shape.y,
      width: shape.width,
      height: shape.height,
      ...look,
    } as Skeleton;
  }
  add(api, make([plan]), { select: false, instead: (e) => e.id === last.id });
}
