"use client";
import { useRef, useState } from "react";
import { buttonVariants } from "@/components/ui/button";

/** The class code with Copy and a full-screen view for projecting in a classroom. */
export function ClassCode({ code, link }: { code: string; link: string }) {
  const [copied, setCopied] = useState<string | null>(null);
  const big = useRef<HTMLDialogElement>(null);
  async function copy(value: string, what: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(`${what} copied`);
    } catch {
      setCopied("Copying is blocked in this browser. Select the code instead.");
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <span className="text-text-2">Class code</span>
      <span
        className="rounded-md bg-surface px-3 py-1.5 font-mono text-lg font-semibold tracking-wider"
        data-testid="class-code"
      >
        {code}
      </span>
      <button
        type="button"
        onClick={() => void copy(code, "Code")}
        className="min-h-11 font-medium text-accent hover:underline"
      >
        Copy code
      </button>
      <button
        type="button"
        onClick={() => void copy(link, "Link")}
        className="min-h-11 font-medium text-accent hover:underline"
      >
        Copy link
      </button>
      <button
        type="button"
        onClick={() => big.current?.showModal()}
        className="min-h-11 font-medium text-accent hover:underline"
      >
        Show big
      </button>
      <span role="status" className="text-muted">
        {copied}
      </span>
      <dialog
        ref={big}
        aria-label="Class code"
        className="dialog m-0 h-dvh max-h-none w-screen max-w-none bg-bg p-6 text-text open:grid open:place-items-center"
      >
        <div className="text-center">
          <p className="text-[min(5vw,2.25rem)] leading-snug font-medium wrap-anywhere">
            Go to {link.replace(/^https?:\/\//, "")}
          </p>
          <p className="mt-2 text-[min(4vw,1.5rem)] text-text-2">
            or type this code in the Join box on Home
          </p>
          <p className="mt-4 font-mono text-[min(16vw,10rem)] leading-none font-semibold tracking-wider">
            {code}
          </p>
          <button
            type="button"
            autoFocus
            onClick={() => big.current?.close()}
            className={buttonVariants({ variant: "secondary", size: "lg", className: "mt-8" })}
          >
            Close
          </button>
        </div>
      </dialog>
    </div>
  );
}
