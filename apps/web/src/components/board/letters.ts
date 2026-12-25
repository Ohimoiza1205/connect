import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";

/**
 * Safari never says that the letters of a whiteboard have arrived (no "loadingdone"), and a board
 * draws its words only once: every note stayed in a stand-in font until somebody touched it. Each
 * font does say it for itself, so we pass that on. Said twice, as in other browsers, it does nothing.
 */
const heard = new WeakSet<FontFace>();

export function passOnLetters(fonts: FontFaceSet = document.fonts) {
  for (const font of fonts) {
    if (heard.has(font)) continue;
    heard.add(font);
    font.loaded.then(
      () =>
        fonts.dispatchEvent(
          Object.assign(new Event("loadingdone"), { fontfaces: [font] as readonly FontFace[] }),
        ),
      () => undefined,
    );
  }
}

/** For every place that shows a board. Its fonts are known to the browser after its first change. */
export function hearLetters(api: ExcalidrawImperativeAPI) {
  const stop = api.onChange(() => {
    if (![...document.fonts].some((f) => f.family.includes("Nunito"))) return;
    passOnLetters();
    stop();
  });
  return stop;
}
