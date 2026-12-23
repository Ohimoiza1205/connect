import type { MetadataRoute } from "next";
import { serverEnv } from "@/lib/env";
import { footerNav, mainNav } from "@/lib/site";

// APP_URL is only known on the running server, not when the image is built.
export const dynamic = "force-dynamic";

/** Every public page, taken from the site's own navigation so it cannot fall behind. */
export default function sitemap(): MetadataRoute.Sitemap {
  const paths = ["/", ...[...mainNav, ...footerNav.flatMap((g) => g.links)].map((l) => l.href)];
  const pages = new Set(paths.map((p) => p.split("#")[0]!));
  return [...pages].map((p) => ({ url: new URL(p, serverEnv().APP_URL).href }));
}
