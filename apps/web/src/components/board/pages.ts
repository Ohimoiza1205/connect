import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";

/** A picture or page that people write on, not a formula or graph that was put on the board (D-087). */
export const isPage = (e: { type: string; customData?: Record<string, unknown> }) =>
  e.type === "image" && !e.customData?.made;

/** Pictures and pages lie still while people write on them, until somebody wants to move them. */
export const hasFixedPages = (api: ExcalidrawImperativeAPI) =>
  api.getSceneElements().some((e) => isPage(e) && e.locked);

export function fixPages(api: ExcalidrawImperativeAPI, locked: boolean) {
  const now = Date.now();
  api.updateScene({
    elements: api.getSceneElements().map((e) =>
      isPage(e) && e.locked !== locked
        ? {
            ...e,
            locked,
            version: e.version + 1,
            versionNonce: Math.floor(Math.random() * 2 ** 31),
            updated: now,
          }
        : e,
    ),
    appState: { selectedElementIds: {} },
  });
  api.setActiveTool({ type: locked ? "freedraw" : "selection" });
}
