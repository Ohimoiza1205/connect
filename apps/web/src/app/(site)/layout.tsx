import type { Metadata, Viewport } from "next";
import { SiteFooter } from "@/components/site/footer";
import { SiteHeader, SiteNotice } from "@/components/site/header";
import { SkipLink } from "@/components/site/skip-link";
import "@/components/site/site.css";
import { Visits } from "@/components/visits/visits";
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
          alt: "Video meetings with a whiteboard. A Connect call with six people.",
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
      <SkipLink />
      <SiteNotice />
      <SiteHeader />
      <main id="main" className="flex flex-1 flex-col outline-none">
        {children}
      </main>
      <SiteFooter />
      <Visits />
    </div>
  );
}
