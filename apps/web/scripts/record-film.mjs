// Exports the home page film as a video file for social posts (D-037).
//
//   npm run dev                                   (in another terminal)
//   npm run film:record -w @connect/web           -> film-wide.mp4 (16:10)
//   npm run film:record -w @connect/web -- --vertical   -> film-vertical.mp4 (1080 x 1920, reels)
//
// The film is drawn from code, so every frame is exact: the script opens the home page with
// ?record, steps the film's clock frame by frame, takes a picture of each frame and joins them
// with ffmpeg (install it from https://ffmpeg.org, or `winget install ffmpeg` on Windows).
// Options: --url=http://localhost:3000  --fps=30  --out=path.mp4  --vertical
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { chromium } from "@playwright/test";

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, "").split("=");
    return [k, v ?? true];
  }),
);
const url = String(args.url ?? "http://localhost:3000");
const fps = Number(args.fps ?? 30);
const vertical = Boolean(args.vertical);
const out = path.resolve(String(args.out ?? (vertical ? "film-vertical.mp4" : "film-wide.mp4")));

if (spawnSync("ffmpeg", ["-version"]).status !== 0) {
  console.error("ffmpeg was not found. Install it and run this again.");
  process.exit(1);
}

const frames = mkdtempSync(path.join(tmpdir(), "connect-film-"));
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined,
});
try {
  // 1200 px wide page at 2x: the film renders about 2,200 px wide, sharp after scaling.
  const page = await browser.newPage({
    viewport: { width: 1200, height: 900 },
    deviceScaleFactor: 2,
  });
  await page.goto(`${url}/?record`, { waitUntil: "networkidle" });
  await page.waitForFunction(() => window.__connectFilm !== undefined);
  await page.evaluate(() => document.fonts.ready);
  const film = page.locator("[data-film]");
  await film.scrollIntoViewIfNeeded();
  // Square corners and no shadow, so no page colour shows at the edges of the video.
  await film.evaluate((el) => {
    el.style.borderRadius = "0";
    el.style.boxShadow = "none";
  });
  const duration = await page.evaluate(() => window.__connectFilm.duration);
  const total = Math.round(duration * fps);
  for (let i = 0; i < total; i++) {
    await page.evaluate((t) => window.__connectFilm.seek(t), i / fps);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r(null))));
    await film.screenshot({
      path: path.join(frames, `${String(i).padStart(5, "0")}.jpg`),
      type: "jpeg",
      quality: 92,
    });
    if (i % fps === 0) process.stdout.write(`\rframe ${i + 1} of ${total}`);
  }
  process.stdout.write("\n");
} finally {
  await browser.close();
}

const filter = vertical
  ? // Reels: the film centred on the room's own colour.
    "scale=1080:-2:flags=lanczos,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:color=0x111317"
  : "scale=1920:-2:flags=lanczos";
const result = spawnSync(
  "ffmpeg",
  [
    "-y",
    "-loglevel",
    "error",
    "-framerate",
    String(fps),
    "-i",
    path.join(frames, "%05d.jpg"),
    "-vf",
    filter,
    "-c:v",
    "libx264",
    "-preset",
    "slow",
    "-crf",
    "18",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    out,
  ],
  { stdio: "inherit" },
);
rmSync(frames, { recursive: true, force: true });
if (result.status !== 0) process.exit(result.status ?? 1);
console.log(`Saved ${out}`);
