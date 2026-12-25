/**
 * Live captions (REC-04, D-035). Each person's own browser turns their own speech into text,
 * on the device only (`processLocally`), and sends the text to the call. No audio leaves the
 * device for captions, and nothing is stored. Browsers without on-device speech recognition
 * cannot caption their speaker, but still show everyone else's captions.
 */

export type CaptionSupport = "available" | "downloadable" | "unavailable";

/** The parts of the Web Speech API used here (not in TypeScript's DOM types yet). */
interface Recognition extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  processLocally: boolean;
  start(): void;
  stop(): void;
  abort(): void;
}
interface RecognitionStatic {
  new (): Recognition;
  available?: (o: { langs: string[]; processLocally: boolean }) => Promise<string>;
  install?: (o: { langs: string[]; processLocally: boolean }) => Promise<boolean>;
}
type ResultEvent = Event & {
  resultIndex: number;
  results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
};

function api(): RecognitionStatic | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionStatic };
  return w.SpeechRecognition ?? null;
}

/** Whether this browser can caption its user's speech without sending audio anywhere. */
export async function captionSupport(lang: string): Promise<CaptionSupport> {
  const R = api();
  if (!R?.available) return "unavailable";
  try {
    const state = await R.available({ langs: [lang], processLocally: true });
    if (state === "available") return "available";
    if (state === "downloadable" || state === "downloading") return "downloadable";
    return "unavailable";
  } catch {
    return "unavailable";
  }
}

/** Download the browser's speech model for this language (needs a click). */
export async function installCaptions(lang: string): Promise<boolean> {
  const R = api();
  if (!R?.install) return false;
  try {
    return await R.install({ langs: [lang], processLocally: true });
  } catch {
    return false;
  }
}

/**
 * Caption this device's microphone until the returned function is called. `onText` gets each
 * phrase as it grows (final = false) and once complete (final = true).
 */
export function startCaptions(
  lang: string,
  onText: (id: string, text: string, final: boolean) => void,
): () => void {
  const R = api();
  if (!R) return () => undefined;
  let active = true;
  let phrase = crypto.randomUUID().slice(0, 12);
  const rec = new R();
  rec.lang = lang;
  rec.continuous = true;
  rec.interimResults = true;
  rec.processLocally = true;
  rec.addEventListener("result", (e) => {
    const ev = e as ResultEvent;
    for (let i = ev.resultIndex; i < ev.results.length; i++) {
      const r = ev.results[i]!;
      const text = r[0].transcript.trim();
      if (text) onText(phrase, text, r.isFinal);
      if (r.isFinal) phrase = crypto.randomUUID().slice(0, 12);
    }
  });
  // Recognition stops by itself after silence; keep it going while captions are wanted. If it ends
  // as soon as it starts, something is in its way: then not a hundred times a second.
  let began = Date.now();
  let wait: ReturnType<typeof setTimeout> | undefined;
  rec.addEventListener("end", () => {
    if (!active) return;
    wait = setTimeout(
      () => {
        began = Date.now();
        try {
          rec.start();
        } catch {
          // Already started.
        }
      },
      Date.now() - began < 1000 ? 3000 : 0,
    );
  });
  try {
    rec.start();
  } catch {
    // Already started.
  }
  return () => {
    active = false;
    clearTimeout(wait);
    rec.abort();
  };
}

export type CaptionLine = {
  id: string;
  who: string;
  text: string;
  final: boolean;
  at: number;
  /** The same in the reader's language, once this device has translated it. */
  translated?: string;
};

/** Most caption lines on screen at once (as in Meet): older ones scroll away. */
export const MAX_CAPTION_LINES = 3;

/**
 * Add or update a caption line. A phrase that is still growing replaces its earlier version;
 * lines older than `ttl` milliseconds are dropped.
 */
export function mergeCaption(
  lines: readonly CaptionLine[],
  next: CaptionLine,
  now: number,
  ttl = 8000,
): CaptionLine[] {
  const kept = lines.filter((l) => l.id !== next.id && now - l.at < ttl);
  // Until the longer sentence is translated, the shorter one stays: no jumping between languages.
  const translated = next.translated ?? lines.find((l) => l.id === next.id)?.translated;
  return [...kept, translated === undefined ? next : { ...next, translated }].slice(
    -MAX_CAPTION_LINES,
  );
}

/** A transcript as plain text, one line per finished phrase: "[10:04] Ada: Hello". */
export function transcriptText(
  title: string,
  lines: readonly { who: string; text: string; at: number }[],
  timeZone?: string,
): string {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone,
  });
  return [
    `${title}: transcript from live captions`,
    "Captions are made automatically and may contain mistakes.",
    "",
    ...lines.map((l) => `[${fmt.format(l.at)}] ${l.who}: ${l.text}`),
    "",
  ].join("\n");
}
