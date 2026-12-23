import type { Metadata } from "next";
import { cookies } from "next/headers";
import { LettersPicker } from "@/components/app/letters-picker";
import { ThemePicker } from "@/components/app/theme-picker";
import { LETTERS_COOKIE, THEME_COOKIE, lettersFrom, themeFrom } from "@/lib/theme";
import { setLettersAction, setThemeAction } from "@/server/actions/theme";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Text size and colors" };

/** The size of the letters, and light or dark. Kept on this device only. */
export default async function AppearancePage() {
  await requireActiveUser();
  const jar = await cookies();
  const theme = themeFrom(jar.get(THEME_COOKIE)?.value);
  const letters = lettersFrom(jar.get(LETTERS_COOKIE)?.value);
  return (
    <section aria-labelledby="look-h">
      <h2 id="look-h" className="text-xl font-semibold tracking-tight">
        Text size and colors
      </h2>
      <p className="mt-1 mb-5 text-text-2">This is remembered on this device.</p>
      <LettersPicker letters={letters} save={setLettersAction} />
      <div className="mt-8">
        <ThemePicker theme={theme} save={setThemeAction} />
      </div>
    </section>
  );
}
