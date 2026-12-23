"use client";

/** Most pages shown from one PDF, so one file cannot fill a phone or a whiteboard. */
export const MAX_PDF_PAGES = 30;
/** No page is drawn with more pixels than this, whatever size it says it has. */
const MAX_PIXELS = 4_000_000;
/**
 * The biggest picture inside a PDF that is unpacked: a page scanned at 600 dots an inch, or a
 * 48 megapixel photo. A bigger one is left out, which looks like an empty page.
 */
const MAX_PICTURE = 50_000_000;
const MAX_CANVAS_BYTES = 64_000_000;
/** A file made to keep the computer busy is given up after this. */
const PATIENCE_MS = 20_000;

export type OpenPdf = {
  /** Pages that can be drawn. */
  pages: number;
  /** The file has more pages than that. */
  more: boolean;
  /** Width and height of a page, in no particular unit. */
  size: (page: number) => Promise<{ width: number; height: number }>;
  /** Draws a page this many pixels wide, or less when it would be too big. */
  draw: (page: number, canvas: HTMLCanvasElement, width: number) => Promise<void>;
  close: () => void;
};

/**
 * Opens a PDF from someone else in a worker of its own: nothing in it runs, and a file that is
 * broken or made to be heavy ends that worker, not the page.
 */
export async function openPdf(data: Uint8Array): Promise<OpenPdf> {
  const pdfjs = await import("pdfjs-dist");
  const port = new Worker("/vendor/pdfjs/pdf.worker.min.mjs", { type: "module" });
  const worker = pdfjs.PDFWorker.create({ port });
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    void task.destroy().catch(() => undefined);
    worker.destroy();
    port.terminate();
  };
  const patiently = async <T>(work: Promise<T>): Promise<T> => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        work,
        new Promise<never>((_, fail) => {
          timer = setTimeout(() => fail(new Error("too slow")), PATIENCE_MS);
        }),
      ]);
    } catch (error) {
      close();
      throw error;
    } finally {
      clearTimeout(timer);
    }
  };
  const task = pdfjs.getDocument({
    data,
    worker,
    cMapUrl: "/vendor/pdfjs/cmaps/",
    standardFontDataUrl: "/vendor/pdfjs/standard_fonts/",
    wasmUrl: "/vendor/pdfjs/wasm/",
    enableXfa: false,
    maxImageSize: MAX_PICTURE,
    canvasMaxAreaInBytes: MAX_CANVAS_BYTES,
  });
  const pdf = await patiently(task.promise);
  return {
    pages: Math.min(pdf.numPages, MAX_PDF_PAGES),
    more: pdf.numPages > MAX_PDF_PAGES,
    async size(n) {
      const { width, height } = (await patiently(pdf.getPage(n))).getViewport({ scale: 1 });
      return { width, height };
    },
    async draw(n, canvas, width) {
      const page = await patiently(pdf.getPage(n));
      const base = page.getViewport({ scale: 1 });
      const fits = Math.sqrt(MAX_PIXELS / (base.width * base.height));
      const viewport = page.getViewport({ scale: Math.min(width / base.width, fits) });
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      await patiently(page.render({ canvas, viewport }).promise);
      page.cleanup();
    },
    close,
  };
}
