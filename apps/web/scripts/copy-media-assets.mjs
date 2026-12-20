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
