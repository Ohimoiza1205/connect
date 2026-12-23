import type { Metadata } from "next";
import Link from "next/link";
import { CopyButton } from "@/components/site/copy-button";
import { DeviceCheck } from "@/components/site/device-check";
import { serverEnv } from "@/lib/env";
import { linkPreview } from "@/lib/link-preview";

const description = "See and hear yourself the way they will, before the call.";

export const metadata: Metadata = {
  title: "Check your camera and sound",
  description,
  ...linkPreview({
    title: "Check your camera and sound",
    description,
    picture: "check",
    alt: "Check your camera and sound. A hand-drawn person, waving.",
  }),
};

export default function CheckPage() {
  return (
    <div className="keepsake-page mx-auto w-full max-w-7xl px-5 pt-10 pb-24 sm:pt-16 lg:px-8">
      <h1 className="site-h1 max-w-4xl">Check your camera and sound.</h1>
      <p className="mt-4 mb-8 text-[1.0625rem] text-text-2 sm:mb-10 sm:text-[1.1875rem]">
        See and hear yourself the way they will.
      </p>
      <DeviceCheck />
      <p className="only-without-js text-[1.0625rem] text-text-2">
        This check needs JavaScript, which is off in this browser. The{" "}
        <Link href="/help" className="site-link">
          Help Center
        </Link>{" "}
        says what to do when nobody can see or hear you.
      </p>
      <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-4">
        <p className="text-[1.0625rem] text-text-2">
          Setting up a call with someone? Let them check first.
        </p>
        <CopyButton
          text={new URL("/check", serverEnv().APP_URL).href}
          label="Copy this page's link"
        />
      </div>
    </div>
  );
}
