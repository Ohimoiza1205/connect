"use server";
import { cookies } from "next/headers";
import { THEME_COOKIE, themeFrom } from "@/lib/theme";

/** Remembers how the app looks on this device. A preference only, so no account is needed. */
export async function setThemeAction(value: string) {
  (await cookies()).set(THEME_COOKIE, themeFrom(value), {
    path: "/",
    maxAge: 365 * 86_400,
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.APP_URL?.startsWith("https:") ?? false,
  });
}
