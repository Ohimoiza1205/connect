"use client";

import { useState } from "react";

/** Copies a short text, and says so. Stays out of the way when copying is not possible. */
export function CopyButton({ text, label }: { text: string; label: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
    setTimeout(() => setState("idle"), 2500);
  }
  return (
    <>
      <button type="button" onClick={copy} className="site-button site-button-lg site-button-quiet">
        {state === "copied" ? "Copied" : label}
      </button>
      <span role="status" className={state === "failed" ? "text-sm text-danger" : "sr-only"}>
        {state === "copied" ? "Copied to the clipboard." : ""}
        {state === "failed" ? "Copying is blocked here. Select the address instead." : ""}
      </span>
    </>
  );
}
