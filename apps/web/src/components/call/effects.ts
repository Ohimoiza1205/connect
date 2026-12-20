"use client";
import {
  BackgroundProcessor,
  supportsBackgroundProcessors,
  type BackgroundProcessorWrapper,
} from "@livekit/track-processors";
import type { LocalVideoTrack } from "livekit-client";

/** Background effects (D-026). They run on the person's own device; no extra video leaves it. */
export const EFFECTS = [
  { id: "none", label: "None" },
  { id: "slight", label: "Slight blur" },
  { id: "blur", label: "Blur" },
  { id: "plain-light", label: "Plain", image: "/backgrounds/plain-light.jpg" },
  { id: "office", label: "Office", image: "/backgrounds/office.jpg" },
  { id: "library", label: "Library", image: "/backgrounds/library.jpg" },
  { id: "deep-blue", label: "Deep blue", image: "/backgrounds/deep-blue.jpg" },
] as const;

export type EffectId = (typeof EFFECTS)[number]["id"];

const STORAGE_KEY = "connect.background";
// Served from our own site (scripts/copy-media-assets.mjs), never from a third-party CDN.
const ASSETS = {
  tasksVisionFileSet: "/vendor/mediapipe/wasm",
  modelAssetPath: "/vendor/mediapipe/selfie_segmenter.tflite",
};

export function effectsSupported(): boolean {
  try {
    return supportsBackgroundProcessors();
  } catch {
    return false;
  }
}

export function savedEffect(): EffectId {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return EFFECTS.some((e) => e.id === value) ? (value as EffectId) : "none";
  } catch {
    return "none";
  }
}

export function saveEffect(id: EffectId, remember: boolean) {
  try {
    if (remember) localStorage.setItem(STORAGE_KEY, id);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Private browsing can block storage; the effect still applies to this call.
  }
}

const processors = new WeakMap<LocalVideoTrack, BackgroundProcessorWrapper>();

/** Apply an effect to the camera track, reusing one processor so switching does not flicker. */
export async function applyEffect(track: LocalVideoTrack, id: EffectId): Promise<void> {
  let processor = processors.get(track);
  if (id === "none") {
    if (processor) await processor.switchTo({ mode: "disabled" });
    return;
  }
  const effect = EFFECTS.find((e) => e.id === id);
  const options =
    id === "slight"
      ? ({ mode: "background-blur", blurRadius: 6 } as const)
      : id === "blur"
        ? ({ mode: "background-blur", blurRadius: 18 } as const)
        : ({
            mode: "virtual-background",
            imagePath: effect && "image" in effect ? effect.image : "",
          } as const);
  if (!processor) {
    processor = BackgroundProcessor({ ...options, assetPaths: ASSETS });
    processors.set(track, processor);
    await track.setProcessor(processor);
  } else {
    await processor.switchTo(options);
  }
}
