import type { Metadata } from "next";
import { cookies } from "next/headers";
import { ThemePicker } from "@/components/app/theme-picker";
import { THEME_COOKIE, themeFrom } from "@/lib/theme";
import { setThemeAction } from "@/server/actions/theme";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Appearance" };

/** Light, dark, or the same as the device. Kept on this device only. */
export default async function AppearancePage() {
  await requireActiveUser();
  const theme = themeFrom((await cookies()).get(THEME_COOKIE)?.value);
  return (
    <section aria-labelledby="look-h">
      <h2 id="look-h" className="text-xl font-semibold tracking-tight">
        Appearance
      </h2>
      <p className="mt-1 mb-5 text-text-2">This is remembered on this device.</p>
      <ThemePicker theme={theme} save={setThemeAction} />
    </section>
  );
}
