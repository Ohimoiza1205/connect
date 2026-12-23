import { encodePass, type PassPoint, type PassQuarter, type Passed } from "@/lib/pass-drawing";

export type Sent = { how: "copied" | "shared" | "closed" | "big" } | { how: "show"; link: string };

/** The share sheet takes a moment to open, and a second press must not go around it. */
let handing = false;

/** Makes the link and hands it over: the share sheet on a phone, the clipboard elsewhere. */
export async function sendLink(drawing: {
  scene: Passed["scene"];
  slices: readonly PassQuarter[];
  strokes: readonly { points: readonly PassPoint[] }[];
}): Promise<Sent> {
  const code = encodePass(drawing);
  return code ? handLink(`${window.location.origin}/draw#${code}`) : { how: "big" };
}

export async function handLink(link: string): Promise<Sent> {
  if (handing) return { how: "closed" };
  handing = true;
  try {
    return await hand(link);
  } finally {
    handing = false;
  }
}

async function hand(link: string): Promise<Sent> {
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
