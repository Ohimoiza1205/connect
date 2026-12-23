/** One sentence for each device that failed, or one for both when the reason is the same. */
export function problemText({ mic, cam }: { mic?: string; cam?: string }): string | null {
  if (!mic || !cam) return mic ?? cam ?? null;
  if (cam === mic) return cam;
  if (cam.replace("camera", "microphone") !== mic) return `${cam} ${mic}`;
  return cam
    .replace("camera", cam.startsWith("No ") ? "camera or microphone" : "camera and microphone")
    .replace("allow it", "allow them")
    .replace("without it", "without them");
}
