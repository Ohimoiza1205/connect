import type { MetadataRoute } from "next";
import { serverEnv } from "@/lib/env";

// APP_URL is only known on the running server, not when the image is built.
export const dynamic = "force-dynamic";

/** Search engines may read the public website. Everything behind sign-in is off limits. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin",
        "/api/",
        "/home",
        "/m/",
        "/boards",
        "/classes",
        "/meetings",
        "/messages",
      ],
    },
    sitemap: new URL("/sitemap.xml", serverEnv().APP_URL).href,
  };
}
