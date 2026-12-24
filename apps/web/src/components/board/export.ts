"use client";
import { loadExcalidraw } from "./asset-path";
import { boardPdf, pictureOf, wholeBoard } from "./tools/output";
import type { WhiteboardHandle } from "./types";

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function safeFileName(title: string): string {
  return (
    title
      .replace(/[\\/:*?"<>|]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 80) || "Board"
  );
}

/** Downloads the whole board as a PDF (a page for each slide), PNG or SVG file. Made in the browser; nothing is uploaded. */
export async function exportBoard(
  { api, paper }: WhiteboardHandle,
  title: string,
  format: "png" | "svg" | "pdf",
) {
  const elements = api.getSceneElements();
  const files = api.getFiles();
  const name = safeFileName(title);
  const from = { elements, files, paper: paper() };
  if (format === "pdf") {
    const pdf = await boardPdf(from);
    if (pdf) download(pdf, `${name}.pdf`);
  } else if (format === "png") {
    const all = wholeBoard(elements);
    if (!all) return;
    const canvas = await pictureOf(from, all, 4000);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/png"));
    if (blob) download(blob, `${name}.png`);
  } else {
    const { exportToSvg } = await loadExcalidraw();
    const appState = {
      ...api.getAppState(),
      viewBackgroundColor: "#ffffff",
      exportBackground: true,
      exportWithDarkMode: false,
    };
    const svg = await exportToSvg({ elements, appState, files, exportPadding: 24 });
    download(new Blob([svg.outerHTML], { type: "image/svg+xml" }), `${name}.svg`);
  }
}
