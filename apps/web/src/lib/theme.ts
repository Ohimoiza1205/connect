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
