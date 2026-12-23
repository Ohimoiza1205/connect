import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";

/** Pictures and pages lie still while people write on them, until somebody wants to move them. */
export const hasFixedPages = (api: ExcalidrawImperativeAPI) =>
  api.getSceneElements().some((e) => e.type === "image" && e.locked);

export function fixPages(api: ExcalidrawImperativeAPI, locked: boolean) {
  const now = Date.now();
  api.updateScene({
    elements: api.getSceneElements().map((e) =>
      e.type === "image" && e.locked !== locked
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
