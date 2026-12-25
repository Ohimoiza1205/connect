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

const known = (value: string | null | undefined): EffectId | null =>
  EFFECTS.find((e) => e.id === value)?.id ?? null;

/** What this call begins with, and whether every call on this device does. */
export function savedEffect(code: string): { id: EffectId; everyCall: boolean } {
  try {
    const always = known(localStorage.getItem(STORAGE_KEY));
    // Chosen in this call: it holds after a lost connection, a reload and in a breakout room.
    const [where, now] = (sessionStorage.getItem(STORAGE_KEY) ?? "").split(" ");
    const here = where === code ? known(now) : null;
    return { id: here ?? always ?? "none", everyCall: always !== null && always !== "none" };
  } catch {
    return { id: "none", everyCall: false };
  }
}

export function saveEffect(code: string, id: EffectId, everyCall: boolean) {
  try {
    sessionStorage.setItem(STORAGE_KEY, `${code} ${id}`);
    if (everyCall) localStorage.setItem(STORAGE_KEY, id);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Private browsing can block storage; the effect still applies until this page is left.
  }
}

function optionsFor(id: EffectId) {
  const effect = EFFECTS.find((e) => e.id === id);
  if (id === "slight") return { mode: "background-blur", blurRadius: 6 } as const;
  if (id === "blur") return { mode: "background-blur", blurRadius: 18 } as const;
  return {
    mode: "virtual-background",
    imagePath: effect && "image" in effect ? effect.image : "",
  } as const;
}

/**
 * For turning the camera on: the background is there before anyone sees a picture. Applied a
 * moment later, others would see the room behind the person first (D-098).
 */
export function cameraWith(id: EffectId): { processor?: BackgroundProcessorWrapper } {
  if (id === "none" || !effectsSupported()) return {};
  return { processor: BackgroundProcessor({ ...optionsFor(id), assetPaths: ASSETS }) };
}

/** Apply an effect to the camera track, reusing one processor so switching does not flicker. */
export async function applyEffect(track: LocalVideoTrack, id: EffectId): Promise<void> {
  const processor = track.getProcessor() as BackgroundProcessorWrapper | undefined;
  if (id === "none") {
    // Stopped, not only switched off: it would go on working through every picture.
    if (processor) await track.stopProcessor();
    return;
  }
  if (!processor) {
    await track.setProcessor(BackgroundProcessor({ ...optionsFor(id), assetPaths: ASSETS }));
  } else {
    await processor.switchTo(optionsFor(id));
  }
}

const TICK_MS = 500;
/** So long the page may be busy with more than half of its time. The model loads first. */
const SLOW_MS = 10_000;

/**
 * How late a clock runs, tick by tick: true when the page has had less than half of its time for
 * ten seconds on end. Buttons take seconds to answer then.
 */
export function slowness() {
  let since: number | null = null;
  let fine = 0;
  return (lateMs: number, now: number): boolean => {
    if (lateMs < TICK_MS) {
      // One good moment in between does not mean that it is over.
      if (++fine > 1) since = null;
      return false;
    }
    fine = 0;
    since ??= now;
    return now - since >= SLOW_MS;
  };
}

/** Without a strong graphics chip an effect can make the whole call unusable. */
export function watchSlow(onSlow: () => void): () => void {
  let slow = slowness();
  let timer: ReturnType<typeof setTimeout>;
  // Each tick starts the next: a repeating clock would hurry to catch up after every delay.
  const next = () => {
    const due = performance.now() + TICK_MS;
    timer = setTimeout(() => {
      const now = performance.now();
      // Browsers slow the clocks of a page that nobody looks at, and a laptop may have slept.
      if (document.hidden || now - due > 30_000) slow = slowness();
      else if (slow(now - due, now)) return onSlow();
      next();
    }, TICK_MS);
  };
  next();
  return () => clearTimeout(timer);
}
