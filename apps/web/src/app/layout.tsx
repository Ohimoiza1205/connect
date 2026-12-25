import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { connection } from "next/server";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource-variable/schibsted-grotesk";
import { EarlyPress } from "@/components/early/early-press";
import { cn } from "@/lib/cn";
import {
  LETTERS_COOKIE,
  THEME_COOKIE,
  lettersClass,
  lettersFrom,
  themeClass,
  themeFrom,
} from "@/lib/theme";
import { FeedbackDialog } from "@/components/feedback/feedback-dialog";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Connect", template: "%s | Connect" },
  description: "Meet, teach, learn and collaborate in one place.",
  icons: { icon: "/favicon.svg", apple: "/icons/apple.png" },
  appleWebApp: { title: "Connect" },
};

async function theme() {
  return themeFrom((await cookies()).get(THEME_COOKIE)?.value);
}

export async function generateViewport(): Promise<Viewport> {
  const chosen = await theme();
  // The on-screen keyboard makes the page shorter, so a message box stays above it.
  const base: Viewport = { interactiveWidget: "resizes-content" };
  if (chosen === "light") return { ...base, themeColor: "#ffffff" };
  if (chosen === "dark") return { ...base, themeColor: "#14171d" };
  return {
    ...base,
    themeColor: [
      { media: "(prefers-color-scheme: light)", color: "#ffffff" },
      { media: "(prefers-color-scheme: dark)", color: "#14171d" },
    ],
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Every page renders per request so it can carry the CSP nonce from src/proxy.ts (D-021).
  await connection();
  const letters = lettersFrom((await cookies()).get(LETTERS_COOKIE)?.value);
  return (
    <html
      lang="en"
      className={cn("h-full antialiased", themeClass(await theme()), lettersClass(letters))}
    >
      <body className="flex min-h-full flex-col">
        <EarlyPress />
        {children}
        <FeedbackDialog />
      </body>
    </html>
  );
}
