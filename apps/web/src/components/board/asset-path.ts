declare global {
  interface Window {
    EXCALIDRAW_ASSET_PATH?: string | string[];
  }
}

/**
 * Excalidraw reads this when its module loads, so it must be set before any import of
 * @excalidraw/excalidraw. Fonts then load from our own site (copied by
 * scripts/copy-media-assets.mjs) instead of a CDN.
 */
export function setOwnAssetPath() {
  if (typeof window !== "undefined") window.EXCALIDRAW_ASSET_PATH = "/vendor/excalidraw/";
}

/** Loads Excalidraw's exports (export and import helpers), after setting the asset path. */
export async function loadExcalidraw() {
  setOwnAssetPath();
  return import("@excalidraw/excalidraw");
}

// Also set as soon as this module loads: the bundler may load Excalidraw's chunk before the
// lazy loader's own code runs.
setOwnAssetPath();
