"use client";
/**
 * A formula as a picture made of plain shapes, so it needs no fonts and looks the same for
 * everybody (D-081). MathJax is large and loads only when somebody writes a formula.
 */
import { mathjax } from "mathjax-full/js/mathjax.js";
import { TeX } from "mathjax-full/js/input/tex.js";
import { SVG } from "mathjax-full/js/output/svg.js";
import { liteAdaptor } from "mathjax-full/js/adaptors/liteAdaptor.js";
import { RegisterHTMLHandler } from "mathjax-full/js/handlers/html.js";
import "mathjax-full/js/input/tex/ams/AmsConfiguration.js";
import { toTex } from "@/lib/board/formula";

export type Picture = { svg: string; width: number; height: number };

const adaptor = liteAdaptor();
RegisterHTMLHandler(adaptor);
const page = mathjax.document("", {
  // Only the basics: nothing that can load, link or define something.
  InputJax: new TeX({ packages: ["base", "ams"], maxBuffer: 4096, maxMacros: 200 }),
  OutputJax: new SVG({ fontCache: "none" }),
});

/** Pixels for one "ex" of the font: a size that can be read from the back of a class. */
const EX = 18;
const AIR = 6;

export function formulaPicture(typed: string, color = "#1e1e1e"): Picture | null {
  if (!typed.trim() || typed.length > 500) return null;
  const node = page.convert(toTex(typed), { display: true, em: 16, ex: 8, containerWidth: 1e6 });
  const svg = adaptor.innerHTML(node);
  if (svg.includes("data-mjx-error") || svg.includes('data-mml-node="merror"')) return null;
  const size = (name: string) =>
    Number(new RegExp(`${name}="([\\d.]+)ex"`).exec(svg)?.[1] ?? 0) * EX;
  const [w, h] = [size("width"), size("height")];
  if (!w || !h) return null;
  const width = Math.ceil(w) + 2 * AIR;
  const height = Math.ceil(h) + 2 * AIR;
  const inner = svg
    .replace(/<svg /, `<svg x="${AIR}" y="${AIR}" `)
    .replace(/ style="[^"]*"/, "")
    .replace(/width="[\d.]+ex"/, `width="${Math.ceil(w)}"`)
    .replace(/height="[\d.]+ex"/, `height="${Math.ceil(h)}"`)
    .replaceAll("currentColor", color);
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${inner}</svg>`,
    width,
    height,
  };
}
