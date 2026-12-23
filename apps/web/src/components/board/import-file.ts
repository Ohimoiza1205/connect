"use client";
import { openPdf } from "@/lib/pdf";
import { panelRoom } from "./page-arrows";
import { goTo, lookAt, lookAtPage } from "./view";
import { loadExcalidraw } from "./asset-path";
import type {
  BinaryFileData,
  DataURL,
  ExcalidrawImperativeAPI,
} from "@excalidraw/excalidraw/types";
import type { FileId } from "@excalidraw/excalidraw/element/types";

/** Pages are drawn at most this wide (pixels), enough to read and write on. */
const PAGE_WIDTH = 1400;
const MAX_FILE_BYTES = 40 * 1024 * 1024;

export type ImportResult =
  { ok: true; pages: number; truncated: boolean } | { ok: false; error: string };

async function sha1(data: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(data));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function readDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

function imageSize(dataUrl: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = reject;
    img.src = dataUrl;
  });
}

/** Where something that is added goes: to the right of what is there. */
export function importedPlace(existing: readonly { x: number; width: number }[]) {
  const right = existing.reduce((m, e) => Math.max(m, e.x + e.width), 0);
  return { x: existing.length > 0 ? right + 80 : 0, y: 0 };
}

/** Re-encodes an image to at most PAGE_WIDTH wide, as JPEG, so boards stay small. */
async function shrink(dataUrl: string): Promise<{ url: string; width: number; height: number }> {
  const { width, height } = await imageSize(dataUrl);
  if (width <= PAGE_WIDTH && dataUrl.length < 1_500_000) return { url: dataUrl, width, height };
  const scale = Math.min(1, PAGE_WIDTH / width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext("2d")!;
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return { url: canvas.toDataURL("image/jpeg", 0.85), width: canvas.width, height: canvas.height };
}

async function renderPdf(file: File, onProgress: (done: number, total: number) => void) {
  const pdf = await openPdf(new Uint8Array(await file.arrayBuffer()));
  const pages: { url: string; width: number; height: number }[] = [];
  try {
    for (let n = 1; n <= pdf.pages; n++) {
      const canvas = document.createElement("canvas");
      await pdf.draw(n, canvas, PAGE_WIDTH);
      // The edge of the paper, which is as white as the board.
      const ctx = canvas.getContext("2d")!;
      ctx.strokeStyle = "#c3c7d1";
      ctx.lineWidth = 3;
      ctx.strokeRect(1.5, 1.5, canvas.width - 3, canvas.height - 3);
      pages.push({
        url: canvas.toDataURL("image/jpeg", 0.85),
        width: canvas.width,
        height: canvas.height,
      });
      onProgress(n, pdf.pages);
    }
  } finally {
    pdf.close();
  }
  return { pages, truncated: pdf.more };
}

/**
 * Adds a PDF (one image per page, stacked top to bottom) or an image to the right of what is on
 * the board, so people can write on it. The pages are fixed in place: an eraser or an arrow key must
 * not take the worksheet away from under the writing (see pages.ts). Everything happens in the browser.
 */
export async function importFile(
  api: ExcalidrawImperativeAPI,
  file: File,
  onProgress: (done: number, total: number) => void = () => {},
): Promise<ImportResult> {
  if (file.size > MAX_FILE_BYTES) return { ok: false, error: "That file is over 40 MB." };
  const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  const isImage = file.type.startsWith("image/");
  if (!isPdf && !isImage) return { ok: false, error: "Choose a PDF or an image." };

  let pages: { url: string; width: number; height: number }[];
  let truncated = false;
  try {
    if (isPdf) ({ pages, truncated } = await renderPdf(file, onProgress));
    else pages = [await shrink(await readDataUrl(file))];
  } catch {
    return { ok: false, error: "That file could not be read." };
  }

  const { convertToExcalidrawElements } = await loadExcalidraw();
  const existing = api.getSceneElements();
  const { x, y: top } = importedPlace(existing);
  let y = top;
  const files: BinaryFileData[] = [];
  const skeletons = [];
  const now = Date.now();
  for (const p of pages) {
    const id = (await sha1(p.url)) as FileId;
    files.push({
      id,
      dataURL: p.url as DataURL,
      mimeType: p.url.startsWith("data:image/png") ? "image/png" : "image/jpeg",
      created: now,
    });
    skeletons.push({
      type: "image" as const,
      fileId: id,
      x,
      y,
      width: p.width,
      height: p.height,
      locked: true,
      customData: { page: true },
    });
    y += p.height + 40;
  }
  api.addFiles(files);
  const added = convertToExcalidrawElements(skeletons);
  api.updateScene({ elements: [...existing, ...added] });
  const v = api.getAppState();
  const place =
    pages.length > 1 ? lookAtPage(added[0]!, v, panelRoom(v.width, false)) : lookAt(added, v);
  if (place) goTo(api, place);
  else api.scrollToContent(added, { fitToViewport: true });
  return { ok: true, pages: pages.length, truncated };
}
