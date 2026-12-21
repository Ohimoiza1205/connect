"use client";
import { loadExcalidraw } from "./asset-path";
import type {
  BinaryFileData,
  DataURL,
  ExcalidrawImperativeAPI,
} from "@excalidraw/excalidraw/types";
import type { FileId } from "@excalidraw/excalidraw/element/types";

/** Most pages read from one PDF, so one import cannot make a board too large to sync. */
export const MAX_PDF_PAGES = 30;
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
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/vendor/pdfjs/pdf.worker.min.mjs";
  const task = pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    cMapUrl: "/vendor/pdfjs/cmaps/",
    standardFontDataUrl: "/vendor/pdfjs/standard_fonts/",
    wasmUrl: "/vendor/pdfjs/wasm/",
    enableXfa: false,
  });
  const pdf = await task.promise;
  const total = Math.min(pdf.numPages, MAX_PDF_PAGES);
  const pages: { url: string; width: number; height: number }[] = [];
  for (let n = 1; n <= total; n++) {
    const page = await pdf.getPage(n);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: PAGE_WIDTH / base.width });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    await page.render({ canvas, viewport }).promise;
    pages.push({
      url: canvas.toDataURL("image/jpeg", 0.85),
      width: canvas.width,
      height: canvas.height,
    });
    page.cleanup();
    onProgress(n, total);
  }
  const truncated = pdf.numPages > MAX_PDF_PAGES;
  await task.destroy();
  return { pages, truncated };
}

/**
 * Adds a PDF (one image per page, stacked top to bottom) or an image to the right of what is on
 * the board, so people can write on it. Everything happens in the browser.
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
  const right = existing.reduce((m, e) => Math.max(m, e.x + e.width), 0);
  const x = existing.length > 0 ? right + 80 : 0;
  let y = 0;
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
    skeletons.push({ type: "image" as const, fileId: id, x, y, width: p.width, height: p.height });
    y += p.height + 40;
  }
  api.addFiles(files);
  const added = convertToExcalidrawElements(skeletons);
  api.updateScene({ elements: [...existing, ...added] });
  api.scrollToContent(added, { fitToViewport: true });
  return { ok: true, pages: pages.length, truncated };
}
