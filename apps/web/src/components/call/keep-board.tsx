"use client";
import { useState } from "react";
import type { BoardCopy } from "@/components/board/export";
import { Button } from "@/components/ui/button";
import { reportFailure } from "@/lib/report-problem";

/** After a call: the whiteboard to keep, also for a guest who has no account to find it in. */
export function KeepBoard({ board, title }: { board: BoardCopy; title: string }) {
  const [state, setState] = useState<"" | "busy" | "done" | "failed">("");
  return (
    <section
      aria-labelledby="keep-board"
      className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-border-subtle pt-6"
    >
      <h2 id="keep-board" className="mr-auto text-lg font-semibold tracking-tight">
        Whiteboard from this call
      </h2>
      <Button
        variant="secondary"
        disabled={state === "busy"}
        onClick={() => {
          setState("busy");
          import("@/components/board/export")
            .then((m) => m.downloadPdf(board, title))
            .then(
              () => setState("done"),
              () => {
                setState("failed");
                reportFailure("board_keep");
              },
            );
        }}
      >
        Download as a PDF
      </Button>
      <p role="status" className="basis-full text-text-2 empty:hidden">
        {
          {
            "": "",
            busy: "",
            done: "Saved in your downloads.",
            failed: "Something went wrong. Check your connection and try again.",
          }[state]
        }
      </p>
    </section>
  );
}
