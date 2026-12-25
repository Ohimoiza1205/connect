import type { Metadata } from "next";
import Link from "next/link";
import { CopyButton } from "@/components/site/copy-button";
import { DeviceCheck } from "@/components/site/device-check";
import { serverEnv } from "@/lib/env";
import { linkPreview } from "@/lib/link-preview";

const description = "See and hear yourself as others will, before a call.";

export const metadata: Metadata = {
  title: "Camera and sound check",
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
      <h1 className="site-h1 mb-8 max-w-4xl sm:mb-10">Camera and sound check</h1>

      <DeviceCheck />
      <p className="only-without-js text-[1.0625rem] text-text-2">
        This check needs JavaScript, which is off in this browser. The{" "}
        <Link href="/help" className="site-link">
          Help page
        </Link>{" "}
        says what to do when nobody can see or hear you.
      </p>
      <div className="mt-8">
        <CopyButton
          text={new URL("/check", serverEnv().APP_URL).href}
          label="Copy this page's link"
        />
      </div>
    </div>
  );
}
