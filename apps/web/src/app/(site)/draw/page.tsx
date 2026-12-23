import type { Metadata } from "next";
import { PassThePen } from "@/components/site/pass-the-pen";

export const metadata: Metadata = {
  title: "A drawing for you",
  description: "Open it, watch it draw itself, add something and pass it back. No account needed.",
};

export default function DrawPage() {
  return (
    <div className="mx-auto w-full max-w-7xl px-5 pt-10 pb-24 sm:pt-16 lg:px-8">
      <PassThePen />
    </div>
  );
}
