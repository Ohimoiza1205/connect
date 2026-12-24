"use client";
/** Pictures of a whiteboard, or of its pages, with the paper under them (D-081). */
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { BinaryFiles } from "@excalidraw/excalidraw/types";
import { pdfOf, type PdfPage } from "@/lib/board/pdf-file";
import { loadExcalidraw } from "../asset-path";
import { pagesOf } from "../view";
import type { Paper } from "./live";
import { paintPaper } from "./paper";
import { boundsOf, type Box } from "./scene";

/** The long side of a page, in pixels: sharp when printed, and a phone can still make it. */
const LONG = 2200;
const MAX_PAGES = 60;

type Source = { elements: readonly ExcalidrawElement[]; files: BinaryFiles; paper: Paper };

export async function pictureOf(from: Source, box: Box, long = LONG): Promise<HTMLCanvasElement> {
  const { exportToCanvas, getCommonBounds } = await loadExcalidraw();
  const scale = Math.min(3, long / Math.max(box.width, box.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(box.width * scale));
  canvas.height = Math.max(1, Math.round(box.height * scale));
  const ctx = canvas.getContext("2d")!;
  paintPaper(ctx, from.paper, box, scale);
  const inside = from.elements.filter((e) => {
    if (e.isDeleted || e.type === "frame") return false;
    const [x0, y0, x1, y1] = getCommonBounds([e]);
    return x0 < box.x + box.width && x1 > box.x && y0 < box.y + box.height && y1 > box.y;
  });
  if (inside.length === 0) return canvas;
  const [x, y, right, bottom] = getCommonBounds(inside);
  // One long arrow out of the page must not make a picture that no browser can hold.
  const most = Math.min(scale, 8000 / Math.max(right - x, bottom - y));
  const drawn = await exportToCanvas({
    elements: inside.map((e) => ({ ...e, frameId: null })) as never,
    files: from.files,
    appState: { exportBackground: false, exportWithDarkMode: false },
    exportPadding: 0,
    getDimensions: (width: number, height: number) => ({
      width: width * most,
      height: height * most,
      scale: most,
    }),
  });
  ctx.drawImage(
    drawn,
    (x - box.x) * scale,
    (y - box.y) * scale,
    (drawn.width / most) * scale,
    (drawn.height / most) * scale,
  );
  return canvas;
}

/** Everything on the board, with some air around it. */
export function wholeBoard(elements: readonly ExcalidrawElement[]): Box | null {
  const drawn = elements.filter((e) => !e.isDeleted);
  if (drawn.length === 0) return null;
  const b = boundsOf(drawn);
  return { x: b.x - 32, y: b.y - 32, width: b.width + 64, height: b.height + 64 };
}

/** A PDF with one page for each page or slide on the board, or the whole board on one. */
export async function boardPdf(from: Source): Promise<Blob | null> {
  const pages: Box[] = pagesOf(from.elements).slice(0, MAX_PAGES);
  const whole = wholeBoard(from.elements);
  if (!whole) return null;
  const out: PdfPage[] = [];
  for (const box of pages.length > 0 ? pages : [whole]) {
    const canvas = await pictureOf(from, box);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.9));
    if (!blob) return null;
    out.push({
      jpeg: new Uint8Array(await blob.arrayBuffer()),
      width: canvas.width,
      height: canvas.height,
    });
  }
  return new Blob([pdfOf(out)], { type: "application/pdf" });
}
