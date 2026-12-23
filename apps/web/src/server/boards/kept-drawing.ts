import { randomInt, randomUUID } from "node:crypto";
import * as Y from "yjs";
import {
  applyElementOperations,
  getDeltaOperationsForElements,
  type YElement,
} from "@connect/whiteboard-sync/diff";
import {
  CIRCLE_POINTS,
  CROSS_POINTS,
  SLICE_CENTRES,
  SLICE_POINTS,
  type Point,
} from "@/components/site/lesson/drawing-model";
import { scenes } from "@/components/site/lesson/scenes";
import type { KeptDrawing } from "@/lib/kept-drawing";

/*
 * Turns the home page drawing into real, editable whiteboard elements (D-044). The browser sends
 * only numbers and names; every element is built here, complete, because the board shows what is
 * in the shared document as it is.
 */
const SCALE = 1.6;
/** Room for the board's own toolbar above the drawing. */
const TOP = 70;
const INK = "#1e1e1e";
const YOU = "#1d5bd6";
const GUEST = "#1e7f4f";

type Element = { id: string; version: number; type: string } & Record<string, unknown>;

function element(type: string, x: number, y: number, more: Record<string, unknown>): Element {
  return {
    id: randomUUID(),
    type,
    x,
    y,
    width: 0,
    height: 0,
    angle: 0,
    strokeColor: INK,
    backgroundColor: "transparent",
    fillStyle: "solid",
    strokeWidth: 2,
    strokeStyle: "solid",
    roughness: 0,
    opacity: 100,
    groupIds: [],
    frameId: null,
    index: null,
    roundness: null,
    seed: randomInt(1, 2 ** 31 - 1),
    version: 1,
    versionNonce: randomInt(1, 2 ** 31 - 1),
    isDeleted: false,
    boundElements: null,
    updated: Date.now(),
    link: null,
    locked: false,
    ...more,
  };
}

/** Lines keep their first point as their place on the board and the rest relative to it. */
function line(type: "line" | "freedraw", at: readonly Point[], more: Record<string, unknown>) {
  const first = at[0]!;
  const points = at.map((p) => [(p.x - first.x) * SCALE, (p.y - first.y) * SCALE]);
  const xs = points.map((p) => p[0]!);
  const ys = points.map((p) => p[1]!);
  return element(type, first.x * SCALE, first.y * SCALE + TOP, {
    points,
    width: Math.max(...xs) - Math.min(...xs),
    height: Math.max(...ys) - Math.min(...ys),
    lastCommittedPoint: null,
    ...(type === "line"
      ? { startBinding: null, endBinding: null, startArrowhead: null, endArrowhead: null }
      : { pressures: [], simulatePressure: true }),
    ...more,
  });
}

function words(text: string, x: number, y: number, size: number, centred = false) {
  const fontSize = size * SCALE;
  const rows = text.split("\n");
  // A little generous: a box that is too narrow would cut the last letter off.
  const width = Math.max(...rows.map((r) => r.length)) * fontSize * 0.6;
  return element("text", x * SCALE - (centred ? width / 2 : 0), y * SCALE + TOP, {
    text,
    originalText: text,
    fontSize,
    fontFamily: 5, // Excalifont, the board's handwriting
    textAlign: centred ? "center" : "left",
    verticalAlign: "top",
    containerId: null,
    autoResize: true,
    lineHeight: 1.25,
    width,
    height: rows.length * fontSize * 1.25,
  });
}

export function keptElements(drawing: KeptDrawing): Element[] {
  const scene = scenes[drawing.scene];
  const circle = [randomUUID()];
  const fills = drawing.slices.flatMap((who, i) => {
    if (!who) return [];
    const at = SLICE_POINTS[i]!;
    return [
      line("line", [...at, at[0]!], {
        strokeColor: "transparent",
        backgroundColor: who === "you" ? YOU : GUEST,
        fillStyle: "hachure",
        strokeWidth: 2,
        opacity: 75,
        groupIds: circle,
      }),
    ];
  });
  const outline = [CIRCLE_POINTS, ...CROSS_POINTS].map((at) =>
    line("line", at, { groupIds: circle, roundness: { type: 2 } }),
  );
  const pen = drawing.strokes.map((s) =>
    line(
      "freedraw",
      s.map(([x, y]) => ({ x, y })),
      { strokeColor: YOU, strokeWidth: 1 },
    ),
  );
  return [
    words(scene.board, 62, 36, 28),
    element("rectangle", 372 * SCALE, 84 * SCALE + TOP, {
      width: 148 * SCALE,
      height: 92 * SCALE,
      strokeColor: "transparent",
      backgroundColor: "#fff3bf",
    }),
    words(scene.note.join("\n"), 386, 106, 18),
    ...fills,
    ...outline,
    ...(scene.labels ?? []).map((label, i) =>
      words(label, SLICE_CENTRES[i]!.x, SLICE_CENTRES[i]!.y - 12, 21, true),
    ),
    ...pen,
  ];
}

/** The same drawing as a saved whiteboard document, ready for the sync server to open. */
export function keptBoardState(drawing: KeptDrawing): { title: string; state: Uint8Array } {
  const doc = new Y.Doc();
  const { operations } = getDeltaOperationsForElements([], keptElements(drawing));
  applyElementOperations(doc.getArray<YElement>("elements"), operations, "kept-drawing");
  const state = Y.encodeStateAsUpdate(doc);
  doc.destroy();
  return { title: scenes[drawing.scene].board, state };
}
