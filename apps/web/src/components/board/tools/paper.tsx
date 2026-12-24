"use client";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { useEffect, useRef } from "react";
import type { Paper } from "./live";

/** One tile of each paper, in the measure of the board. */
const TILES: Record<Exclude<Paper, "plain">, { w: number; h: number; path: string; dot?: true }> = {
  squared: { w: 40, h: 40, path: "M0 .5H40M.5 0V40" },
  lined: { w: 40, h: 48, path: "M0 .5H40" },
  dots: { w: 32, h: 32, path: "M16 16h.01", dot: true },
  music: { w: 40, h: 144, path: "M0 24H40M0 38H40M0 52H40M0 66H40M0 80H40" },
};
const LIGHT = "#cfd8e6";
const DARK = "#3a414d";

const tileUrl = (t: (typeof TILES)["dots"], color: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${t.w} ${t.h}" width="${t.w}" height="${t.h}"><path d="${t.path}" stroke="${color}" stroke-width="${t.dot ? 3 : 1}" stroke-linecap="round" fill="none"${t.dot ? "" : ' vector-effect="non-scaling-stroke"'}/></svg>`,
  )}")`;

/** Squared, lined, dotted or music paper under the drawing. It moves and grows with the board. */
export function PaperSheet({ api, paper }: { api: ExcalidrawImperativeAPI; paper: Paper }) {
  const sheet = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (paper === "plain") return;
    const before = api.getAppState().viewBackgroundColor;
    api.updateScene({ appState: { viewBackgroundColor: "transparent" } });
    return () =>
      api.updateScene({
        appState: { viewBackgroundColor: before === "transparent" ? "#ffffff" : before },
      });
  }, [api, paper]);
  useEffect(() => {
    if (paper === "plain") return;
    const tile = TILES[paper];
    const place = () => {
      const el = sheet.current;
      const v = api.getAppState();
      if (!el) return;
      // From far away every fourth line is enough.
      let zoom: number = v.zoom.value;
      const color = v.theme === "dark" ? DARK : LIGHT;
      const at = { x: v.scrollX * zoom, y: v.scrollY * zoom };
      while (tile.w * zoom < 9) zoom *= 4;
      el.style.backgroundColor = v.theme === "dark" ? "#121212" : "#ffffff";
      el.style.backgroundImage = tileUrl(tile, color);
      el.style.backgroundSize = `${tile.w * zoom}px ${tile.h * zoom}px`;
      el.style.backgroundPosition = `${at.x}px ${at.y}px`;
    };
    place();
    const stops = [api.onScrollChange(place), api.onChange(place)];
    return () => stops.forEach((s) => s());
  }, [api, paper]);
  if (paper === "plain") return null;
  return <div ref={sheet} data-paper={paper} aria-hidden className="absolute inset-0" />;
}

/** The same paper on a picture of the board, from this corner of it. */
export function paintPaper(
  ctx: CanvasRenderingContext2D,
  paper: Paper,
  box: { x: number; y: number; width: number; height: number },
  scale: number,
) {
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, box.width * scale, box.height * scale);
  if (paper === "plain") return;
  const t = TILES[paper];
  const path = new Path2D(t.path);
  ctx.save();
  ctx.scale(scale, scale);
  ctx.translate(-box.x, -box.y);
  ctx.strokeStyle = LIGHT;
  ctx.lineCap = "round";
  ctx.lineWidth = t.dot ? 3 : 1;
  const first = { x: Math.floor(box.x / t.w), y: Math.floor(box.y / t.h) };
  const last = { x: (box.x + box.width) / t.w, y: (box.y + box.height) / t.h };
  if ((last.x - first.x) * (last.y - first.y) < 60_000)
    for (let i = first.x; i <= last.x; i++)
      for (let j = first.y; j <= last.y; j++) {
        ctx.save();
        ctx.translate(i * t.w, j * t.h);
        ctx.stroke(path);
        ctx.restore();
      }
  ctx.restore();
}
