import type { Metadata, Viewport } from "next";
import { SiteFooter } from "@/components/site/footer";
import { SiteHeader, SiteNotice } from "@/components/site/header";
import "@/components/site/site.css";
import { serverEnv } from "@/lib/env";

/** Link previews and search basics. Every page is its own canonical address. */
export function generateMetadata(): Metadata {
  return {
    metadataBase: new URL(serverEnv().APP_URL),
    alternates: { canonical: "./" },
    openGraph: {
      siteName: "Connect",
      type: "website",
      locale: "en",
      images: [
        {
          url: "/opengraph-image.png",
          width: 1200,
          height: 630,
          alt: "Meet, draw and teach in one place. A hand-drawn circle with three quarters shaded.",
        },
      ],
    },
    twitter: { card: "summary_large_image" },
  };
}

export const viewport: Viewport = { themeColor: "#ffffff" };

/** The public website is always light, whatever the system setting (D-041). */
export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="site-light flex min-h-dvh flex-1 flex-col">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-accent px-4 py-2 text-on-accent focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <SiteNotice />
      <SiteHeader />
      <main id="main" className="flex flex-1 flex-col">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
