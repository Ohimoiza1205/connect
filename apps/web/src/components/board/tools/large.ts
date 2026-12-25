"use client";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { importedPlace } from "../import-file";
import { newId } from "./live";
import {
  add,
  boundsOf,
  freePlace,
  madeOf,
  make,
  type Box,
  type Made,
  type Skeletons,
} from "./scene";

/** The letters a board is written in have to be there before anything is measured with them. */
export const lettersReady = () =>
  Promise.all(
    ['20px "Nunito"', '20px "Excalifont"'].map((f) =>
      document.fonts.load(f, "Aa1").catch(() => undefined),
    ),
  );

/** Room for something large: in the middle of an empty board, or beside what is there. */
export function newPlace(api: ExcalidrawImperativeAPI, size: { width: number; height: number }) {
  const all = api.getSceneElements();
  return all.length === 0 ? freePlace(api, size) : importedPlace(all);
}

/** Something with many parts that people will write in: shown whole, nothing picked. */
export async function addLarge(api: ExcalidrawImperativeAPI, plan: Skeletons) {
  await lettersReady();
  const made = make(plan);
  const b = boundsOf(made);
  const at = newPlace(api, b);
  const placed = made.map((e) => ({ ...e, x: e.x - b.x + at.x, y: e.y - b.y + at.y }));
  add(api, placed as ExcalidrawElement[], { select: "nothing" });
  api.setActiveTool({ type: "selection" });
  api.scrollToContent(placed as ExcalidrawElement[], {
    fitToViewport: true,
    viewportZoomFactor: 0.72,
    maxZoom: 1,
  });
}

/**
 * Something drawn from a text, which can be opened and changed again: a mind map or a flowchart.
 * `plan` gets how far to move everything, and the name that keeps its parts together.
 */
export async function drawFromText(
  api: ExcalidrawImperativeAPI,
  kind: "mind" | "flow",
  size: Box,
  before: Extract<Made, { kind: "mind" | "flow" }> | undefined,
  plan: (dx: number, dy: number, id: string) => Skeletons,
) {
  await lettersReady();
  const id = before?.id ?? newId();
  const old = before
    ? api.getSceneElements().filter((e) => {
        const m = madeOf(e);
        return m?.kind === kind && m.id === id;
      })
    : [];
  // Where it was, or where there is room.
  const was = old.length > 0 ? boundsOf(old) : null;
  const at = was
    ? { x: was.x + was.width / 2 - size.width / 2, y: was.y + was.height / 2 - size.height / 2 }
    : newPlace(api, size);
  const made = make(plan(at.x - size.x, at.y - size.y, id));
  const parts = new Set(old.map((e) => e.id));
  add(api, made, {
    select: "nothing",
    instead: (e) =>
      parts.has(e.id) || ("containerId" in e && e.containerId !== null && parts.has(e.containerId)),
  });
  api.setActiveTool({ type: "selection" });
  if (!was)
    api.scrollToContent(made, { fitToViewport: true, viewportZoomFactor: 0.72, maxZoom: 1 });
}
