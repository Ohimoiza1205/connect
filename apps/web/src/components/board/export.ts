"use client";
import { loadExcalidraw } from "./asset-path";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";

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

/** Downloads the whole board as a PNG or SVG file. Made in the browser; nothing is uploaded. */
export async function exportBoard(
  api: ExcalidrawImperativeAPI,
  title: string,
  format: "png" | "svg",
) {
  const { exportToBlob, exportToSvg } = await loadExcalidraw();
  const elements = api.getSceneElements();
  const appState = { ...api.getAppState(), exportBackground: true, exportWithDarkMode: false };
  const files = api.getFiles();
  const name = safeFileName(title);
  if (format === "png") {
    const blob = await exportToBlob({
      elements,
      appState,
      files,
      mimeType: "image/png",
      exportPadding: 24,
    });
    download(blob, `${name}.png`);
  } else {
    const svg = await exportToSvg({ elements, appState, files, exportPadding: 24 });
    download(new Blob([svg.outerHTML], { type: "image/svg+xml" }), `${name}.svg`);
  }
}
