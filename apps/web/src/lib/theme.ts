/** How the app looks: light unless the person chose otherwise in Settings. */
export const THEME_COOKIE = "connect.theme";
export const THEMES = ["light", "dark", "system"] as const;
export type Theme = (typeof THEMES)[number];

export function themeFrom(value: string | undefined): Theme {
  return THEMES.find((t) => t === value) ?? "light";
}

/** The class for <html>. No class means "follow the device" (globals.css). */
export function themeClass(theme: Theme): string {
  return theme === "system" ? "" : theme;
}

/** How large the letters are, for people who would rather not change their whole device. */
export const LETTERS_COOKIE = "connect.letters";
export const LETTERS = ["normal", "large", "larger"] as const;
export type Letters = (typeof LETTERS)[number];

export function lettersFrom(value: string | undefined): Letters {
  return LETTERS.find((t) => t === value) ?? "normal";
}

/** The class for <html>. Every size in the app is in rem, so all of it grows together. */
export function lettersClass(letters: Letters): string {
  return letters === "normal" ? "" : `letters-${letters}`;
}
