"use client";
import { CaptureUpdateAction, convertToExcalidrawElements } from "@excalidraw/excalidraw";
import type { ExcalidrawElement, FileId } from "@excalidraw/excalidraw/element/types";
import type {
  BinaryFileData,
  DataURL,
  ExcalidrawImperativeAPI,
} from "@excalidraw/excalidraw/types";
import { boundsOf, type Box } from "./box";

export type Skeletons = NonNullable<Parameters<typeof convertToExcalidrawElements>[0]>;
export type Skeleton = Skeletons[number];
export { boundsOf, type Box };

/** What was put here by a tool, and what it was made from, so that it can be changed again. */
export type Made =
  | { kind: "note" }
  | { kind: "cover" }
  | { kind: "measure"; id: string }
  | { kind: "formula"; text: string; color: string }
  | { kind: "graph"; curves: string[]; reach: number; values?: Record<string, number> }
  | { kind: "mind"; text: string; id: string }
  | { kind: "flow"; text: string; id: string };

export const madeOf = (e: { customData?: Record<string, unknown> } | undefined) =>
  e?.customData?.made as Made | undefined;

const nonce = () => Math.floor(Math.random() * 2 ** 31);

/** What can be seen now, clear of the tools above and below. */
export function viewBox(api: ExcalidrawImperativeAPI): Box {
  const v = api.getAppState();
  const zoom = v.zoom.value;
  return {
    x: -v.scrollX,
    y: -v.scrollY,
    width: v.width / zoom,
    height: v.height / zoom,
  };
}

const meet = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** The part of the view that no tools stand in front of. */
function clearView(api: ExcalidrawImperativeAPI): Box {
  const v = viewBox(api);
  const { zoom, width } = api.getAppState();
  const [left, right, top, bottom] = [
    width >= 1000 ? 232 : 12,
    // Beside an open panel, which some tools leave open.
    width >= 1024 ? 12 + (document.querySelector("[data-board-panel]")?.clientWidth ?? 0) : 12,
    width < 1024 ? 140 : 84,
    76,
  ].map((n) => n / zoom.value) as [number, number, number, number];
  return {
    x: v.x + left,
    y: v.y + top,
    width: v.width - left - right,
    height: v.height - top - bottom,
  };
}

/** The nearest free place to the middle of what can be seen, or null when there is none. */
function freeSpot(api: ExcalidrawImperativeAPI, size: { width: number; height: number }) {
  const v = clearView(api);
  const taken = api
    .getSceneElements()
    .filter((e) => !e.locked && e.type !== "frame")
    .map((e) => boundsOf([e]));
  const middle = { x: v.x + (v.width - size.width) / 2, y: v.y + (v.height - size.height) / 2 };
  const step = { x: size.width + 24, y: size.height + 24 };
  const tries: { x: number; y: number }[] = [];
  for (let i = -4; i <= 4; i++)
    for (let j = -3; j <= 3; j++)
      tries.push({ x: middle.x + i * step.x, y: middle.y + j * step.y });
  const far = (p: { x: number; y: number }) => Math.hypot(p.x - middle.x, p.y - middle.y);
  const inside = tries
    .filter(
      (p) =>
        p.x >= v.x &&
        p.y >= v.y &&
        p.x + size.width <= v.x + v.width &&
        p.y + size.height <= v.y + v.height,
    )
    .sort((a, b) => far(a) - far(b));
  return inside.find((p) => !taken.some((t) => meet({ ...p, ...size }, t))) ?? null;
}

/** Where something new goes: a free place on the screen, or else beside everything. */
export function freePlace(api: ExcalidrawImperativeAPI, size: { width: number; height: number }) {
  const spot = freeSpot(api, size);
  if (spot) return spot;
  const all = api.getSceneElements();
  if (all.length > 0) {
    const b = boundsOf(all);
    return { x: b.x + b.width + 40, y: b.y };
  }
  const v = clearView(api);
  return {
    x: v.x + (v.width - size.width) / 2,
    y: v.y + Math.max(0, (v.height - size.height) / 2),
  };
}

/** Whether all of it is on the screen now. */
export function inSight(api: ExcalidrawImperativeAPI, b: Box): boolean {
  const v = viewBox(api);
  return (
    b.x >= v.x && b.y >= v.y && b.x + b.width <= v.x + v.width && b.y + b.height <= v.y + v.height
  );
}

/** Goes to something new that landed outside the screen. */
export function see(api: ExcalidrawImperativeAPI, made: readonly ExcalidrawElement[]) {
  if (!inSight(api, boundsOf(made))) api.scrollToContent(made, { fitToContent: true });
}

/**
 * Everything, with some of it taken off. What is taken off stays in the list as deleted: "Undo" goes
 * wrong, and takes other things along, when it is missing.
 */
const without = (api: ExcalidrawImperativeAPI, gone: (e: ExcalidrawElement) => boolean) =>
  api.getSceneElementsIncludingDeleted().map((e) =>
    !e.isDeleted && gone(e)
      ? {
          ...e,
          isDeleted: true,
          version: e.version + 1,
          versionNonce: nonce(),
          updated: Date.now(),
        }
      : e,
  );

/** Turns plans into drawn things. Slides are made from boxes, because a frame needs no contents. */
export function make(skeletons: Skeletons): ExcalidrawElement[] {
  return convertToExcalidrawElements(skeletons, { regenerateIds: false }) as ExcalidrawElement[];
}

/** Adds things on top, picks them, and gives the arrow so that they can be moved at once. */
export function add(
  api: ExcalidrawImperativeAPI,
  made: readonly ExcalidrawElement[],
  opts: { select?: boolean | "nothing"; instead?: (e: ExcalidrawElement) => boolean } = {},
) {
  const { select = true, instead } = opts;
  const kept = without(api, (e) => instead?.(e) ?? false);
  if (select === true) api.setActiveTool({ type: "selection" });
  api.updateScene({
    elements: [...kept, ...made],
    appState: select
      ? {
          selectedElementIds: Object.fromEntries(
            (select === "nothing" ? [] : made)
              .filter((e) => !("containerId" in e && e.containerId))
              .map((e) => [e.id, true]),
          ),
        }
      : undefined,
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });
}

/** Changes one thing for everybody. */
export function change(
  api: ExcalidrawImperativeAPI,
  id: string,
  to: Partial<Record<keyof ExcalidrawElement | "fileId", unknown>>,
) {
  api.updateScene({
    elements: api.getSceneElementsIncludingDeleted().map((e) =>
      e.id === id
        ? ({
            ...e,
            ...to,
            version: e.version + 1,
            versionNonce: nonce(),
            updated: Date.now(),
          } as ExcalidrawElement)
        : e,
    ),
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });
}

function base64(text: string): string {
  let bytes = "";
  for (const b of new TextEncoder().encode(text)) bytes += String.fromCharCode(b);
  return btoa(bytes);
}

/** A drawn picture as a file for a board. The same picture has the same name everywhere. */
export async function svgFile(svg: string): Promise<BinaryFileData> {
  const digest = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(svg));
  return {
    id: [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("") as FileId,
    dataURL: `data:image/svg+xml;base64,${base64(svg)}` as DataURL,
    mimeType: "image/svg+xml",
    created: Date.now(),
  };
}

/** Puts a drawn picture (SVG) on the board, or in the place of one that is changed. */
export async function addPicture(
  api: ExcalidrawImperativeAPI,
  pic: { svg: string; width: number; height: number },
  made: Made,
  instead?: ExcalidrawElement,
): Promise<ExcalidrawElement | undefined> {
  const file = await svgFile(pic.svg);
  const id = file.id as FileId;
  api.addFiles([file]);
  if (instead) {
    // As it is now: it may have been moved since it was picked.
    instead = api.getSceneElements().find((e) => e.id === instead!.id);
    if (!instead) return;
    // As large as it was made by hand, around the same left edge and middle.
    const before = instead.customData?.size as { width: number } | undefined;
    const scale = before ? instead.width / before.width : 1;
    const height = pic.height * scale;
    change(api, instead.id, {
      fileId: id,
      width: pic.width * scale,
      height,
      y: instead.y + (instead.height - height) / 2,
      customData: { made, size: { width: pic.width } },
    });
    return instead;
  }
  const zoom = api.getAppState().zoom.value;
  const room = clearView(api);
  // Never larger than the screen, and on a board seen from far away not a speck.
  const scale = Math.min(
    Math.max(1, 0.8 / zoom),
    (room.width * 0.9) / pic.width,
    (room.height * 0.95) / pic.height,
  );
  const size = { width: pic.width * scale, height: pic.height * scale };
  const drawn = make([
    {
      type: "image",
      fileId: id,
      status: "saved",
      // A ruler belongs on the drawing, not beside it.
      ...(made.kind === "measure"
        ? {
            x: room.x + (room.width - size.width) / 2,
            y: room.y + (room.height - size.height) / 2,
          }
        : freePlace(api, size)),
      ...size,
      customData: { made, size: { width: pic.width } },
    } as Skeleton,
  ]);
  add(api, drawn);
  see(api, drawn);
  return drawn[0];
}

/** Takes everything off, in a step that "Undo" brings back. */
export function clear(api: ExcalidrawImperativeAPI) {
  api.updateScene({
    elements: without(api, () => true),
    appState: { selectedElementIds: {} },
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });
}

/** Takes one thing off, in a step that "Undo" brings back. The board has the keyboard after it. */
export function remove(api: ExcalidrawImperativeAPI, id: string) {
  api.updateScene({
    elements: without(api, (e) => e.id === id),
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });
  document.querySelector<HTMLElement>("[data-board-canvas] .excalidraw-container")?.focus();
}
