"use client";
import { useState } from "react";

export function CopyKey({ text }: { text: string }) {
  const [copied, setCopied] = useState<boolean | null>(null);
  return (
    <p className="flex items-center gap-3 text-sm">
      <button
        type="button"
        className="min-h-10 underline"
        onClick={() =>
          navigator.clipboard.writeText(text).then(
            () => setCopied(true),
            () => setCopied(false),
          )
        }
      >
        Copy the key
      </button>
      <span role="status" className="text-text-2">
        {copied === null ? "" : copied ? "Copied." : "Could not copy. Select it instead."}
      </span>
    </p>
  );
}
