import type { Metadata } from "next";
import { linkPreview } from "@/lib/link-preview";
import { PassThePen } from "@/components/site/pass-the-pen";

const description =
  "Open it, watch it draw itself, add something and pass it back. No account needed.";

export const metadata: Metadata = {
  title: "A drawing for you",
  description,
  ...linkPreview({
    title: "A drawing for you",
    description,
    picture: "drawing",
    alt: "A drawing for you. A hand-drawn smiling face.",
  }),
};

export default function DrawPage() {
  return (
    <div className="keepsake-page mx-auto w-full max-w-7xl px-5 pt-10 pb-24 sm:pt-16 lg:px-8">
      <PassThePen />
    </div>
  );
}
