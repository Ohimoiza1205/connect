"use client";
import type { ExcalidrawElement, FileId } from "@excalidraw/excalidraw/element/types";
import type { BinaryFileData, ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { extent, placed, type Diagram } from "@/lib/board/diagrams";
import { graphSvg } from "@/lib/board/graph";
import { SLIDE, type Ink, type Lesson, type Part } from "@/lib/board/lessons";
import { importedPlace } from "../import-file";
import { panelRoom } from "../page-arrows";
import { goTo, lookAtPage } from "../view";
import type { Picture } from "./formula-picture";
import { lettersReady } from "./large";
import {
  add,
  freePlace,
  make,
  see,
  svgFile,
  viewBox,
  type Made,
  type Skeleton,
  type Skeletons,
} from "./scene";

const INKS: Record<Ink, string> = {
  ink: "#1e1e1e",
  grey: "#5b616c",
  blue: "#1d5bd6",
  red: "#c8302a",
  green: "#0f7b5f",
};
/** Between one slide and the next. */
const GAP = 96;
const PLAIN = { roughness: 0, fillStyle: "solid", strokeWidth: 3 } as const;

/** Turns parts into things for a board, and collects the pictures they need. */
async function drawer() {
  const [{ formulaPicture }] = await Promise.all([import("./formula-picture"), lettersReady()]);
  const files: BinaryFileData[] = [];

  async function picture(
    pic: Picture,
    made: Made,
    x: number,
    y: number,
    scale: number,
  ): Promise<Skeleton> {
    const file = await svgFile(pic.svg);
    files.push(file);
    return {
      type: "image",
      fileId: file.id as FileId,
      status: "saved",
      x,
      y,
      width: pic.width * scale,
      height: pic.height * scale,
      customData: { made, size: { width: pic.width } },
    } as Skeleton;
  }
  async function formula(text: string, x: number, y: number, scale: number, color: string) {
    const pic = formulaPicture(text, color);
    if (!pic) throw new Error(`This formula cannot be read: ${text}`);
    // Formulas are made large. Beside words of 28 pixels they are a little smaller.
    const s = scale * 0.62;
    return picture(pic, { kind: "formula", text, color }, x, y - (pic.height * s) / 2, s);
  }
  const words = (p: Extract<Part, { kind: "say" }>): Skeleton =>
    ({
      type: "text",
      x: p.x,
      y: p.y,
      text: p.text,
      fontSize: p.size ?? 28,
      fontFamily: 6,
      strokeColor: INKS[p.color ?? "ink"],
      ...(p.middle ? { textAlign: "center" } : {}),
    }) as Skeleton;

  async function draw(p: Part): Promise<Skeletons> {
    switch (p.kind) {
      case "say":
        return [words(p)];
      case "formula":
        return [await formula(p.text, p.x, p.y, p.scale ?? 1.4, INKS[p.color ?? "ink"])];
      case "graph": {
        const svg = graphSvg({ curves: p.curves, reach: p.reach });
        const [width, height] = ["width", "height"].map((n) =>
          Number(new RegExp(` ${n}="(\\d+)"`).exec(svg)![1]),
        ) as [number, number];
        const made: Made = { kind: "graph", curves: p.curves, reach: p.reach };
        return [await picture({ svg, width, height }, made, p.x, p.y, p.size / width)];
      }
      case "path": {
        const [x, y] = p.at[0]!;
        return [
          {
            type: p.arrow ? "arrow" : "line",
            x,
            y,
            points: p.at.map(([px, py]) => [px - x, py - y]),
            ...PLAIN,
            strokeWidth: p.width ?? 3,
            strokeStyle: p.dashed ? "dashed" : "solid",
            strokeColor: INKS[p.color ?? "ink"],
            roundness: p.curved ? { type: 2 } : null,
            ...(p.arrow
              ? { endArrowhead: "triangle", startArrowhead: p.arrow === "both" ? "triangle" : null }
              : {}),
          } as unknown as Skeleton,
        ];
      }
      case "box":
      case "circle":
        return [
          {
            type: p.kind === "box" ? "rectangle" : "ellipse",
            x: p.x,
            y: p.y,
            width: p.kind === "box" ? p.width : p.size,
            height: p.kind === "box" ? p.height : p.size,
            ...PLAIN,
            strokeColor: INKS[p.edge ?? "ink"],
            backgroundColor: p.fill ?? "transparent",
            roundness: p.kind === "box" && p.round ? { type: 3 } : null,
          } as Skeleton,
        ];
      case "answer": {
        const cover = {
          type: "rectangle",
          x: p.x,
          y: p.y,
          width: p.width,
          height: 92,
          ...PLAIN,
          strokeColor: "transparent",
          backgroundColor: "#c9dbfb",
          roundness: { type: 3 },
          customData: { made: { kind: "cover" } },
        } as Skeleton;
        const under = p.formula
          ? await formula(p.text, p.x + 24, p.y + 46, 1.4, INKS.blue)
          : words({ kind: "say", x: p.x + 24, y: p.y + 27, text: p.text, size: 28, color: "blue" });
        return [under, cover];
      }
    }
  }

  return { draw, words, files };
}

/** A lesson as things for a board, with its first slide at 0, 0. */
export async function drawLesson(lesson: Lesson) {
  const { draw, words, files } = await drawer();
  const elements: ExcalidrawElement[] = [];
  for (const [i, slide] of lesson.slides.entries()) {
    const y = i * (SLIDE.height + GAP);
    // A frame is made from a box, because the library only makes frames around something.
    const [box] = make([{ type: "rectangle", x: 0, y, ...SLIDE, roughness: 0 } as Skeleton]);
    const frame = {
      ...box!,
      type: "frame",
      name: slide.title,
      roundness: null,
    } as unknown as ExcalidrawElement;
    const plan: Skeletons = [words({ kind: "say", x: 64, y: 52, text: slide.title, size: 44 })];
    for (const p of slide.parts) plan.push(...(await draw(p)));
    // What is on a slide stands under its frame in the list, and belongs to it.
    elements.push(...make(plan).map((e) => ({ ...e, y: e.y + y, frameId: frame.id })), frame);
  }
  return { elements, files };
}

/** Puts a lesson on the board: alone on an empty one, or else beside what is there. */
export async function addLesson(api: ExcalidrawImperativeAPI, lesson: Lesson) {
  const { elements, files } = await drawLesson(lesson);
  const all = api.getSceneElements();
  const at = importedPlace(all);
  api.addFiles(files);
  add(
    api,
    elements.map((e) => ({ ...e, x: e.x + at.x, y: e.y + at.y })),
    { select: false },
  );
  const v = api.getAppState();
  goTo(api, lookAtPage({ ...at, ...SLIDE }, v, panelRoom(v.width, false)));
}

/** Puts a small drawing in a free place, as one piece. */
export async function addDiagram(api: ExcalidrawImperativeAPI, diagram: Diagram) {
  const { draw } = await drawer();
  const own = extent(diagram.parts);
  const room = viewBox(api);
  // Never larger than the screen, and on a board seen from far away not a speck.
  const by = Math.min(
    Math.max(1, 0.8 / api.getAppState().zoom.value),
    (room.width * 0.8) / own.width,
    (room.height * 0.5) / own.height,
  );
  const at = freePlace(api, { width: own.width * by, height: own.height * by });
  const plan: Skeletons = [];
  for (const p of placed(diagram.parts, by, at.x - own.x * by, at.y - own.y * by))
    plan.push(...(await draw(p)));
  const group = crypto.randomUUID();
  const made = make(plan).map((e) => ({ ...e, groupIds: [group] }));
  add(api, made);
  see(api, made);
}
