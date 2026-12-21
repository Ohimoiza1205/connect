import { SiteFooter } from "@/components/site/footer";
import { SiteHeader, SiteNotice } from "@/components/site/header";

/** The public website is always light, whatever the system setting (D-038). */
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
