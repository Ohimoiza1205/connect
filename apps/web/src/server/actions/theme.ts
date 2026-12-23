"use server";
import { cookies } from "next/headers";
import { LETTERS_COOKIE, THEME_COOKIE, lettersFrom, themeFrom } from "@/lib/theme";

async function remember(name: string, value: string) {
  (await cookies()).set(name, value, {
    path: "/",
    maxAge: 365 * 86_400,
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.APP_URL?.startsWith("https:") ?? false,
  });
}

/** Remembers how the app looks on this device. A preference only, so no account is needed. */
export async function setThemeAction(value: string) {
  await remember(THEME_COOKIE, themeFrom(value));
}

export async function setLettersAction(value: string) {
  await remember(LETTERS_COOKIE, lettersFrom(value));
}
