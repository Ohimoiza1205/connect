import { encodePass, type PassPoint, type PassQuarter } from "@/lib/pass-drawing";
import type { SceneId } from "./lesson/scenes";

export type Sent = { how: "copied" | "shared" | "closed" | "big" } | { how: "show"; link: string };

/** Makes the link and hands it over: the share sheet on a phone, the clipboard elsewhere. */
export async function sendLink(drawing: {
  scene: SceneId;
  slices: readonly PassQuarter[];
  strokes: readonly { points: readonly PassPoint[] }[];
}): Promise<Sent> {
  const code = encodePass(drawing);
  if (!code) return { how: "big" };
  const link = `${window.location.origin}/draw#${code}`;
  if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
    try {
      await navigator.share({ url: link });
      return { how: "shared" };
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return { how: "closed" };
    }
  }
  try {
    await navigator.clipboard.writeText(link);
    return { how: "copied" };
  } catch {
    return { how: "show", link };
  }
}
