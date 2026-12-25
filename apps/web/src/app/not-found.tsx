import "@/components/site/site.css";
import type { Metadata } from "next";
import { SiteFooter } from "@/components/site/footer";
import { SiteHeader } from "@/components/site/header";
import { LostConnection } from "@/components/site/lost-connection";
import { SkipLink } from "@/components/site/skip-link";

export const metadata: Metadata = {
  title: "Page not found",
};

/** The 404 page for any address that does not exist (D-037, light since D-041). */
export default function NotFound() {
  return (
    <div className="site-light flex min-h-dvh flex-1 flex-col">
      <SkipLink />
      <SiteHeader />
      <main id="main" className="flex flex-1 flex-col outline-none">
        <LostConnection />
      </main>
      <SiteFooter />
    </div>
  );
}
