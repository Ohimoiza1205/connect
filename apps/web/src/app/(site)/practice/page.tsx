import type { Metadata } from "next";
import { PracticeFor } from "@/components/site/practice-for";
import { linkPreview } from "@/lib/link-preview";

const description =
  "Try joining a call before the real one. Nobody is waiting, and there is nothing to install.";

export const metadata: Metadata = {
  title: "Practice call",
  description,
  ...linkPreview({
    title: "A practice call for you",
    description,
    picture: "practice",
    alt: "Hand-drawn: a smile on a call, and you in the corner.",
  }),
};

export default function PracticePage() {
  return (
    <div className="mx-auto w-full max-w-7xl px-5 pt-10 pb-24 sm:pt-14 lg:px-8">
      <p className="only-without-js mb-6 text-text-2">
        The practice call needs JavaScript, which is off in this browser.
      </p>
      <PracticeFor />
    </div>
  );
}
