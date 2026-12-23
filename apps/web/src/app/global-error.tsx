"use client";

import { useEffect } from "react";
import { reportError } from "@/lib/report-problem";

/**
 * The last resort, when even the page frame failed. It has no stylesheet, so everything it needs is
 * here, and it follows the device's light or dark setting by itself.
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => reportError(error), [error]);
  return (
    <html lang="en" style={{ colorScheme: "light dark" }}>
      <body style={{ margin: 0, fontFamily: "Inter, system-ui, sans-serif", lineHeight: 1.5 }}>
        <title>Connect did not load</title>
        <main style={{ maxWidth: "28rem", margin: "20vh auto 0", padding: "0 20px" }}>
          <h1 style={{ fontSize: "1.25rem" }}>Connect did not load</h1>
          <p>Something went wrong on our side. Please try again in a minute.</p>
          <button
            type="button"
            onClick={() => retry()}
            style={{ font: "inherit", padding: "10px 16px" }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
