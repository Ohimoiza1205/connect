// Draws the pictures that chat apps show for shared links. Run it with the site running:
//   node scripts/link-previews.mjs [http://localhost:3100]
// They are saved in public/ and public/media/previews and committed.
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const site = process.argv[2] ?? "http://localhost:3100";
const out = fileURLToPath(new URL("../public/", import.meta.url));

const face = `<g fill="none" stroke="#1d5bd6" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">
  <path d="M268 78C190 70 116 128 112 214C108 306 178 372 266 370C358 368 418 300 412 212C406 130 346 76 252 84"/>
  <path d="M212 176C211 190 212 200 213 210M310 174C310 188 311 198 311 208"/>
  <path d="M186 258C206 310 316 314 338 254"/></g>
  <g transform="translate(346 262)"><path d="M0 0L13 41L21 24L39 18Z" fill="#1d5bd6" stroke="#fff" stroke-width="3"/></g>`;

// The app itself, for the website.
const app = `<img class="app" src="/media/app/call.webp" alt="">`;

// Without a picture: blue, with the ring of the logo larger than the card.
const pictures = [
  {
    file: "opengraph-image.png",
    words: ["Video", "meetings.", "Whiteboard", "included."],
    art: app,
  },
  {
    file: "media/previews/drawing.png",
    words: ["A drawing", "for you"],
    art: `<svg class="paper" viewBox="0 0 520 460">${face}</svg>`,
  },
  { file: "media/previews/invitation.png", words: ["Join the", "meeting"], art: null },
  { file: "media/previews/practice.png", words: ["Practice", "call"], art: null },
  { file: "media/previews/check.png", words: ["Camera", "and sound", "check"], art: null },
];

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto(`${site}/draw`);
for (const { file, words, art } of pictures) {
  await page.evaluate(
    async ({ words, art }) => {
      document.getElementById("preview")?.remove();
      const mark = document.querySelector("header svg").outerHTML;
      const el = document.createElement("div");
      el.id = "preview";
      el.className = art ? "" : "blue";
      el.innerHTML = `<div class="mark">${mark}<b>connect</b></div>
        <h1>${words.join("<br>")}</h1>${art ?? mark.replace("<svg", '<svg id="big"')}`;
      document.body.append(el);
      const css = new CSSStyleSheet();
      css.replaceSync(`#preview{position:fixed;inset:0;z-index:999;overflow:hidden;background:#fff;color:#0d1117}
        #preview.blue{background:#1d5bd6;color:#fff}
        #preview.blue svg *{stroke:#fff}
        #preview.blue svg circle{fill:#fff;stroke:none}
        #preview .mark{position:absolute;left:72px;top:60px;display:flex;gap:16px;align-items:center;font-size:34px}
        #preview .mark b{font-weight:600;letter-spacing:-.02em}
        #preview .mark svg{width:48px;height:48px}
        #preview h1{position:absolute;left:70px;bottom:62px;font-family:var(--font-display);font-size:84px;line-height:1.02;font-weight:700;letter-spacing:-.035em}
        #preview.blue h1{font-size:112px}
        #preview #big{position:absolute;width:640px;height:640px;right:-70px;top:-5px}
        #preview .app{position:absolute;left:590px;top:72px;height:486px;width:864px;max-width:none;border-radius:24px}
        #preview .paper{position:absolute;right:64px;top:64px;width:566px;height:502px;border-radius:24px;background:#eef1f6}`);
      document.adoptedStyleSheets = [css];
      await document.querySelector("#preview img")?.decode();
      await document.fonts.ready;
    },
    { words, art },
  );
  await page.screenshot({ path: out + file });
}
await browser.close();
