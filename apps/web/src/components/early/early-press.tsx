import { headers } from "next/headers";
import { EarlyPressReady } from "./early-press-ready";
import { WATCH } from "./watch";

/**
 * On a slow connection a page can be read and pressed seconds before its scripts have arrived.
 * Until then a press did nothing, and a form reloaded the page and lost what was typed. This
 * small script notes the last press and what was typed, and early-press-ready.tsx carries them
 * out as soon as the page works. Links, and forms that work without scripts, are left alone.
 */
export async function EarlyPress() {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <>
      <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: WATCH }} />
      <EarlyPressReady />
    </>
  );
}
