import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Not found" };

/** A code that was replaced, a class that was archived, or a slip while typing. */
export default function NoSuchClass() {
  return (
    <div className="max-w-lg pt-6 lg:pt-14">
      <h1 className="text-[1.75rem] leading-tight font-semibold tracking-tight">
        No class with this link
      </h1>
      <p className="mt-2 text-text-2">Ask your teacher for the current one.</p>
      <Link href="/classes" className={buttonVariants({ size: "lg", className: "mt-6" })}>
        Your classes
      </Link>
    </div>
  );
}
