// Copies MediaPipe's WebAssembly files into public/, so background effects load from our own
// site and never from a third-party CDN (privacy: no IP addresses sent to other hosts).
import { cpSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
let pkg;
try {
  pkg = path.dirname(require.resolve("@mediapipe/tasks-vision"));
} catch {
  console.log("copy-media-assets: @mediapipe/tasks-vision not installed, skipping");
  process.exit(0);
}
const from = path.join(pkg, "wasm");
const to = path.join(import.meta.dirname, "..", "public", "vendor", "mediapipe", "wasm");
if (existsSync(from)) {
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
  console.log("copy-media-assets: copied MediaPipe wasm files");
}

// Whiteboard assets (Phase 09): Excalidraw's fonts and the PDF reader's worker, served from our
// own site (D-017: font-src 'self', no CDN).
function copyFrom(pkgName, sub, dest, leaveOut) {
  let base;
  try {
    // Some packages do not export package.json: start from the main file and walk up.
    base = path.dirname(require.resolve(pkgName));
    while (!existsSync(path.join(base, "package.json")) || !base.endsWith(pkgName)) {
      const up = path.dirname(base);
      if (up === base) throw new Error("not found");
      base = up;
    }
  } catch {
    console.log(`copy-media-assets: ${pkgName} not installed, skipping`);
    return;
  }
  const src = path.join(base, sub);
  const out = path.join(import.meta.dirname, "..", "public", "vendor", dest);
  if (!existsSync(src)) return;
  mkdirSync(path.dirname(out), { recursive: true });
  cpSync(src, out, { recursive: true, filter: (from) => !leaveOut?.test(path.basename(from)) });
  console.log(`copy-media-assets: copied ${pkgName}/${sub}`);
}
copyFrom("@excalidraw/excalidraw", "dist/prod/fonts", "excalidraw/fonts");
copyFrom("pdfjs-dist", "build/pdf.worker.min.mjs", "pdfjs/pdf.worker.min.mjs");
copyFrom("pdfjs-dist", "cmaps", "pdfjs/cmaps");
copyFrom("pdfjs-dist", "standard_fonts", "pdfjs/standard_fonts");
// Not the part that runs scripts found in a PDF: Connect never does that.
copyFrom("pdfjs-dist", "wasm", "pdfjs/wasm", /quickjs/i);
