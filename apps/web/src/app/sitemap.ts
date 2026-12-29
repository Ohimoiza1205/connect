import type { MetadataRoute } from "next";
import { serverEnv } from "@/lib/env";
import { publicPages } from "@/lib/visits";

// APP_URL is only known on the running server, not when the image is built.
export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  return publicPages.map((p) => ({ url: new URL(p, serverEnv().APP_URL).href }));
}
