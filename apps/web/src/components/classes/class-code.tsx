"use client";
import { useState } from "react";

/** The class code with Copy and a full-screen view for projecting in a classroom. */
export function ClassCode({ code, link }: { code: string; link: string }) {
  const [copied, setCopied] = useState<string | null>(null);
  const [big, setBig] = useState(false);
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
        onClick={() => setBig(true)}
        className="min-h-11 font-medium text-accent hover:underline"
      >
        Show big
      </button>
      <span role="status" className="text-muted">
        {copied}
      </span>
      {big ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Class code"
          className="fixed inset-0 z-50 grid place-items-center bg-bg p-6"
          onKeyDown={(e) => e.key === "Escape" && setBig(false)}
        >
          <div className="text-center">
            <p className="text-[min(5vw,2.25rem)] leading-snug font-medium">
              Go to {link.replace(/^https?:\/\//, "")}
            </p>
            <p className="mt-2 text-[min(4vw,1.5rem)] text-text-2">
              or type this code in the Join box on Home
            </p>
            <p className="mt-4 font-mono text-[min(18vw,10rem)] leading-none font-semibold tracking-widest">
              {code}
            </p>
            <button
              type="button"
              autoFocus
              onClick={() => setBig(false)}
              className="mt-8 rounded-md border border-border-strong px-4 py-2"
            >
              Close
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
