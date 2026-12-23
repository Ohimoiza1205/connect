import type { Metadata } from "next";

/**
 * What a chat app shows for a link before anyone opens it. Chat apps fetch and keep this, so it
 * never names a person or a meeting. The pictures come from scripts/link-previews.mjs.
 */
export function linkPreview(p: {
  title: string;
  description: string;
  picture: "drawing" | "invitation" | "practice" | "check";
  alt: string;
}): Pick<Metadata, "openGraph" | "twitter"> {
  return {
    openGraph: {
      siteName: "Connect",
      type: "website",
      locale: "en",
      title: p.title,
      description: p.description,
      images: [{ url: `/media/previews/${p.picture}.png`, width: 1200, height: 630, alt: p.alt }],
    },
    twitter: { card: "summary_large_image" },
  };
}
