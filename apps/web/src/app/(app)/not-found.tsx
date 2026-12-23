import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Not found" };

/** A class, meeting or other page that is gone, or that this person may not open. */
export default function NotFound() {
  return (
    <div className="max-w-lg pt-6 lg:pt-14">
      <h1 className="text-[1.75rem] leading-tight font-semibold tracking-tight">
        This page is not here for you
      </h1>
      <p className="mt-2 text-text-2">
        It may have been deleted, or you may not have access to it. If someone sent you the link,
        ask them to let you in.
      </p>
      <Link href="/home" className={buttonVariants({ size: "lg", className: "mt-6" })}>
        Back to Home
      </Link>
    </div>
  );
}
