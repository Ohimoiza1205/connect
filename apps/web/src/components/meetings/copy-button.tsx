"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";

/** Copies text and says so in words for screen readers. */
export function CopyButton({
  text,
  label = "Copy link",
  className,
}: {
  text: string;
  label?: string;
  className?: string;
}) {
  const [said, setSaid] = useState<"" | "Copied" | "Could not copy">("");
  return (
    <>
      <Button
        variant="secondary"
        size={className ? undefined : "sm"}
        className={className}
        onClick={async () => {
          const ok = await navigator.clipboard.writeText(text).then(
            () => true,
            () => false,
          );
          setSaid(ok ? "Copied" : "Could not copy");
          setTimeout(() => setSaid(""), 2000);
        }}
      >
        {said || label}
      </Button>
      <span role="status" className="sr-only">
        {said}
      </span>
    </>
  );
}
