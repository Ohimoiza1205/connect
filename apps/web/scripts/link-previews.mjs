// Draws the pictures that chat apps show for shared links. Run it with the site running:
//   node scripts/link-previews.mjs [http://localhost:3100]
// They are saved in public/media/previews and committed.
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const site = process.argv[2] ?? "http://localhost:3100";
const out = fileURLToPath(new URL("../public/media/previews/", import.meta.url));

const face = `<g fill="none" stroke="#1f7a4d" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">
  <path d="M268 78C190 70 116 128 112 214C108 306 178 372 266 370C358 368 418 300 412 212C406 130 346 76 252 84"/>
  <path d="M212 176C211 190 212 200 213 210M310 174C310 188 311 198 311 208"/>
  <path d="M186 258C206 310 316 314 338 254"/></g>
  <g transform="translate(346 262)"><path d="M0 0L13 41L21 24L39 18Z" fill="#1f7a4d" stroke="#fff" stroke-width="3"/></g>`;
const door = `<g fill="none" stroke="#14171c" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">
  <path d="M150 384C148 280 149 170 152 66C214 62 292 62 356 65C359 170 360 280 358 384"/>
  <path d="M152 66C190 82 232 98 268 108C270 210 270 320 267 418C230 408 188 396 150 384"/>
  <path d="M60 386C90 384 120 385 150 384M358 384C390 385 420 384 456 386"/></g>
  <path d="M240 252C247 250 250 258 246 264C240 268 234 260 240 252" fill="#14171c"/>
  <g fill="none" stroke="#1d5bd6" stroke-width="7" stroke-linecap="round"><path d="M396 170C414 158 430 148 446 142M400 214C420 212 440 212 460 214M396 258C412 266 428 276 442 286"/></g>`;

const wave = `<g fill="none" stroke="#1d5bd6" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" transform="translate(-10 40) scale(1.62)">
  <path d="M160 34C196 33 216 60 214 92C212 126 190 146 160 146C129 146 108 125 107 91C106 60 126 35 160 34"/>
  <path d="M118 66C128 44 146 58 158 48C170 58 190 46 203 64M161 94C158 100 158 103 163 104M141 82L142 91M179 81L180 90M133 108C143 126 177 127 188 107"/>
  <path d="M72 200C78 168 108 154 134 151M248 200C243 168 214 155 187 151"/>
  <path d="M262 196C268 170 268 150 263 132C250 116 246 104 252 100C258 97 264 108 269 114C267 98 266 84 273 83C280 83 279 98 281 111C284 99 288 89 294 92C300 95 294 108 292 118C297 112 304 110 306 116C307 124 295 134 290 146C288 160 290 178 291 196"/></g>`;

const pictures = [
  { file: "drawing.png", words: ["A drawing", "for you."], art: face },
  { file: "invitation.png", words: ["You are", "invited", "to a call."], art: door },
  { file: "check.png", words: ["Check your", "camera", "and sound."], art: wave },
];

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto(`${site}/draw`);
for (const { file, words, art } of pictures) {
  await page.evaluate(
    ({ words, art }) => {
      document.getElementById("preview")?.remove();
      const mark = document.querySelector("header svg").outerHTML;
      const el = document.createElement("div");
      el.id = "preview";
      el.className = "site-light";
      el.innerHTML = `<div class="mark">${mark}<b>connect</b></div>
        <h1>${words.join("<br>")}</h1><svg viewBox="0 0 520 460">${art}</svg>`;
      document.body.append(el);
      const css = new CSSStyleSheet();
      css.replaceSync(`#preview{position:fixed;inset:0;z-index:999;background:#fff;color:#14171c}
        #preview .mark{position:absolute;left:76px;top:64px;display:flex;gap:20px;align-items:center;font-size:32px}
        #preview .mark b{font-weight:600}
        #preview .mark svg{width:44px;height:44px}
        #preview h1{position:absolute;left:74px;bottom:62px;font-size:88px;line-height:1.02;font-weight:700;letter-spacing:-.04em}
        #preview>svg{position:absolute;right:64px;top:64px;width:566px;height:502px;border:1px solid #e3e6eb;border-radius:22px;box-shadow:0 24px 48px -16px rgb(20 23 28/.18)}`);
      document.adoptedStyleSheets = [css];
    },
    { words, art },
  );
  await page.screenshot({ path: out + file });
}
await browser.close();
