/**
 * Words and small decisions for the camera and sound check (/check). Browser makers rename their
 * menus often, so the steps describe where to press and never depend on one exact menu name.
 */
export type Problem =
  "blocked" | "unanswered" | "system" | "inside-app" | "none" | "busy" | "stopped" | "unknown";

export type Browser = "iphone" | "iphone-app" | "android" | "mac-safari" | "firefox" | "computer";

export function whichBrowser(ua: string, touchPoints = 0): Browser {
  // Chrome, Firefox and Edge on an iPhone ask Apple's Settings, not the web address bar.
  if (/CriOS|FxiOS|EdgiOS/.test(ua)) return "iphone-app";
  // An iPad says that it is a Mac. Only its touch screen gives it away.
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1)) return "iphone";
  if (/Android/.test(ua)) return "android";
  if (/Macintosh/.test(ua) && /Safari\//.test(ua) && !/Chrome|Chromium|Firefox|Edg/.test(ua))
    return "mac-safari";
  if (/Firefox\//.test(ua)) return "firefox";
  return "computer";
}

/** Pages opened from a message inside Facebook, Instagram and others run in that app's own window. */
export function insideAnotherApp(ua: string): boolean {
  return /FBAN|FBAV|FB_IAB|Instagram|Snapchat|MicroMessenger|WhatsApp|Line\/|; wv\)/.test(ua);
}

/** Where the browser keeps its answer about the camera, for one line of text. */
export function settingsPlace(browser: Browser): string {
  return {
    iphone: "Tap the small button beside the web address",
    "iphone-app": "Open your phone's Settings and find this browser in the list of apps",
    android: "Tap the small icon to the left of the web address",
    "mac-safari": "Open the Safari menu, then the settings for this website,",
    firefox: "Click the small icon to the left of the web address",
    computer: "Click the small icon beside the web address",
  }[browser];
}

export function unblockSteps(browser: Browser): string[] {
  switch (browser) {
    case "iphone":
      return [
        "Tap the small button beside the web address, then the three dots if you see them.",
        "Find Camera and Microphone, and set both to Allow.",
        "Come back here and press Try again.",
      ];
    case "iphone-app":
      return [
        "Open Settings on your iPhone or iPad, and find this browser in the list of apps.",
        "Turn on Camera and Microphone.",
        "Come back here and press Try again.",
      ];
    case "android":
      return [
        "Tap the small icon to the left of the web address.",
        "Tap Permissions, and turn on Camera and Microphone.",
        "Come back here and press Try again.",
      ];
    case "mac-safari":
      return [
        "Open the Safari menu at the top of the screen, then the settings for this website.",
        "Set Camera and Microphone to Allow.",
        "Come back here and press Try again.",
      ];
    // Firefox has no switches here: a "no" is a line that can be taken away.
    case "firefox":
      return [
        "Click the small icon to the left of the web address.",
        "Click the X next to each Blocked.",
        "Come back here, press Try again and choose Allow.",
      ];
    default:
      return [
        "Click the small icon beside the web address.",
        "Turn on Camera and Microphone.",
        "Come back here and press Try again.",
      ];
  }
}

/**
 * What went wrong. A browser gives the same error when a person says no, closes the question, or
 * the computer itself refuses, so its message and the stored permission are used as hints.
 */
export function problemFrom(
  error: unknown,
  hints: { permission?: PermissionState | null; insideApp?: boolean } = {},
): Problem {
  const name = error instanceof Error || error instanceof DOMException ? error.name : "";
  const message = error instanceof Error || error instanceof DOMException ? error.message : "";
  if (name === "NotAllowedError" || name === "SecurityError") {
    if (hints.insideApp) return "inside-app";
    if (/system/i.test(message)) return "system";
    if (/dismissed/i.test(message)) return "unanswered";
    return hints.permission === "prompt" ? "unanswered" : "blocked";
  }
  if (name === "NotFoundError" || name === "OverconstrainedError") return "none";
  if (name === "NotReadableError" || name === "AbortError") return "busy";
  return "unknown";
}

// No exact MP4 codec: naming one also names a largest picture, and Safari then records nothing.
const videoTypes = ["video/mp4", "video/webm;codecs=vp8,opus", "video/webm"];
const soundTypes = ["audio/mp4", "audio/webm;codecs=opus", "audio/ogg;codecs=opus"];

/** A kind of recording that this browser can make and play. Nothing means: let it choose. */
export function recordingType(
  withPicture: boolean,
  can: (type: string) => boolean,
): string | undefined {
  return (withPicture ? videoTypes : soundTypes).find(can);
}
