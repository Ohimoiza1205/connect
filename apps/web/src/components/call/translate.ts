/**
 * Captions in the reader's own language (D-083). The browser translates on this device with its own
 * models (Chrome and Edge on computers), so no words leave the call and nothing costs money.
 */

interface OneWay {
  translate(text: string): Promise<string>;
}
type Pair = { sourceLanguage: string; targetLanguage: string };
interface TranslatorStatic {
  availability(p: Pair): Promise<string>;
  create(p: Pair): Promise<OneWay>;
}

const api = () =>
  typeof window === "undefined"
    ? undefined
    : (window as unknown as { Translator?: TranslatorStatic }).Translator;

export const canTranslate = () => Boolean(api());

/** "en-US" is "en" for a translator; the two kinds of Chinese are two languages. */
export const shortLang = (l: string) =>
  /^zh-(tw|hk|hant)/i.test(l) ? "zh-Hant" : l.split("-")[0]!.toLowerCase();

export const CAPTION_LANGUAGES = [
  "ar",
  "bn",
  "de",
  "en",
  "es",
  "fr",
  "hi",
  "id",
  "it",
  "ja",
  "ko",
  "nl",
  "pl",
  "pt",
  "ru",
  "tr",
  "uk",
  "vi",
  "zh",
  "zh-Hant",
];

/** Its name as its own speakers write it. */
export const languageName = (l: string) => {
  const name = new Intl.DisplayNames([l], { type: "language" }).of(l) ?? l;
  return name.charAt(0).toLocaleUpperCase(l) + name.slice(1);
};

const ready = new Map<string, Promise<OneWay | null>>();

/** One translator for each pair of languages. Null when the browser has none for it. */
export function translator(from: string, to: string): Promise<OneWay | null> {
  const key = `${from}>${to}`;
  let one = ready.get(key);
  if (!one) {
    const pair = { sourceLanguage: from, targetLanguage: to };
    one = (async () => {
      const t = api();
      if (!t || (await t.availability(pair)) === "unavailable") return null;
      return t.create(pair);
    })().catch(() => {
      // The first download needs a press of a button: a later press may succeed.
      ready.delete(key);
      return null;
    });
    ready.set(key, one);
  }
  return one;
}
