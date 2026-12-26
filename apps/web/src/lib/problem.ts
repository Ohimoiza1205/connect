/**
 * What a browser may tell us when something breaks in it (D-061). Used by the browser to make a
 * report and by the server to check it: anything that is not on these lists is replaced, so a
 * report cannot carry a name, an address or typed words, whoever made it.
 */

/** Failures that throw no error of their own. */
export const FAILURES = {
  call_connect: "A call did not connect",
  call_dropped: "A call was cut off and did not come back",
  call_silent: "Someone's sound or picture did not arrive in a call",
  board_keep: "The whiteboard of a call could not be saved after it",
  board_lesson: "A ready-made lesson could not be put on a whiteboard",
  board_sync: "A whiteboard did not connect for 30 seconds",
  practice_call: "The practice student did not come into a call, or could not be heard",
  camera_effect: "A camera background did not start",
} as const;
export type Failure = keyof typeof FAILURES;

const ERRORS = new Set([
  "AbortError",
  "DataCloneError",
  "Error",
  "EvalError",
  "HierarchyRequestError",
  "InvalidAccessError",
  "InvalidCharacterError",
  "InvalidStateError",
  "NetworkError",
  "NotFoundError",
  "NotReadableError",
  "NotSupportedError",
  "OperationError",
  "QuotaExceededError",
  "RangeError",
  "ReferenceError",
  "SecurityError",
  "SyntaxError",
  "TimeoutError",
  "TypeError",
  "URIError",
]);

/** The words in our own addresses. Everything else is an id, a code or a name. */
export const PAGE_WORDS = new Set(
  (
    "about accessibility account admin answer appearance assignments attendance audit boards book booking brakes calendar calls check " +
    "classes classroom classwork compare contact continue day done draw edit features feedback goodbye grades guardian help history home " +
    "invitation invite join joining keep legal lessons live m meetings messages new notes notifications operations parent people " +
    "policy-update practice privacy products profile report reports search security settings sign-in sign-up signups staff status " +
    "students suspended todos too-young unsubscribe usage users versions waiting welcome whiteboard work"
  ).split(" "),
);

/** "/classes/4f1c.../grades" becomes "/classes/[id]/grades". What follows /m/ is always a code. */
export function pageShape(pathname: string): string {
  const parts = pathname.split("?")[0]!.split("/").filter(Boolean).slice(0, 6);
  return (
    "/" +
    parts
      .map((p, i) => (PAGE_WORDS.has(p) && !(i > 0 && parts[i - 1] === "m") ? p : "[id]"))
      .join("/")
  );
}

/** "TypeError", "React error 418" or one of our own failures. Anything else is "Other". */
export function errorKind(name: string): string {
  if (ERRORS.has(name) || Object.hasOwn(FAILURES, name)) return name;
  return /^React error \d{1,3}$/.test(name) ? name : "Other";
}

const CHUNK = /^chunks\/[\w.~-]{1,120}\.js(?::\d{1,7}){2}$/;

/** "chunks/ab12.js:1:234", or null. The server also looks whether it has that file. */
export const placeInCode = (at: string): string | null => (CHUNK.test(at) ? at : null);

/** Where it happened, when that is in our own code: an extension's error only passes through ours. */
export function frameOf(stack: string): string | null {
  const top = stack.split("\n").find((line) => /:\d+:\d+\)?\s*$/.test(line));
  const at = /\/_next\/static\/(\S+?:\d+:\d+)\)?\s*$/.exec(top ?? "")?.[1];
  return at && !/-extension:|webkit-masked-url:/.test(top!) ? placeInCode(at) : null;
}

/** "Safari 18", "Chrome 141", "Firefox 140", or "Other". */
export function browserOf(ua: string | null): string {
  if (!ua) return "Other";
  const kinds: [string, RegExp][] = [
    ["Edge", /Edg(?:e|A|iOS)?\/(\d{1,3})/],
    ["Samsung", /SamsungBrowser\/(\d{1,3})/],
    ["Firefox", /(?:Firefox|FxiOS)\/(\d{1,3})/],
    ["Chrome on iPhone", /CriOS\/(\d{1,3})/],
    ["Chrome", /(?:Chrome|Chromium)\/(\d{1,3})/],
    ["Safari", /Version\/(\d{1,3})[\d.]* (?:Mobile\/\w+ )?Safari/],
  ];
  for (const [name, re] of kinds) {
    const m = re.exec(ua);
    if (m) return `${name} ${m[1]}`;
  }
  return "Other";
}

/** "call_connect, Safari 18" in words, for the list in Admin. */
export function problemText(name: string): string {
  const [what = "", browser] = name.split(", ");
  const words = Object.hasOwn(FAILURES, what) ? FAILURES[what as Failure] : what;
  return browser ? `${words} (${browser})` : words;
}

export type Problem = { page: string; name: string; at: string | null };

/** The connection went away. Each browser has its own words for it. */
const NETWORK =
  /Failed to fetch|NetworkError when|Load failed|connection was lost|cancelled|network error/i;
/** The app was updated while the page was open. The page says so by itself (error-page.tsx). */
const UPDATED = /ChunkLoadError|UnrecognizedActionError/;
const CHUNK_TEXT = /chunk|dynamically imported module|importing a module script/i;
/** The page was changed by a translator or an extension before React read it. React repairs it. */
const HYDRATION = new Set(["418", "423", "425"]);

/** The report about an error, or null when nothing of ours is broken. */
export function problemFrom(error: unknown, pathname: string): Problem | null {
  // An error with a digest happened on our server, which has counted it.
  if (!(error instanceof Error) || "digest" in error) return null;
  const { name, message } = error;
  if (name === "AbortError" || message.includes("ResizeObserver loop")) return null;
  if (UPDATED.test(name) || CHUNK_TEXT.test(message) || NETWORK.test(message)) return null;
  const react = /Minified React error #(\d{1,3})/.exec(message)?.[1];
  if (react && HYDRATION.has(react)) return null;
  const at = frameOf(error.stack ?? "");
  if (!at) return null;
  return {
    page: pageShape(pathname),
    name: errorKind(react ? `React error ${react}` : name),
    at,
  };
}
