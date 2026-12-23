"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { keepDrawing, packDrawing } from "@/lib/keep-drawing";
import { sendLink, type Sent } from "../send-link";
import { SentNote } from "../sent-note";
import { BoardTools } from "./board-tools";
import { Drawing } from "./drawing";
import { savePicture } from "./save-picture";
import { useFinishedDrawing, useLesson } from "./state";

const NO_PICTURE = "Your browser could not make the picture. A screenshot works too.";

/** The end of the page: the same board, still live, and now the visitor's to keep (D-044). */
export function Keepsake() {
  const lesson = useLesson();
  const { slices, strokes, touched } = useFinishedDrawing();
  // Only clearing the board leaves nothing to keep.
  const made = strokes.length > 0 || slices.includes("you");
  const tool = lesson.tool ?? "pen";
  const router = useRouter();
  const [problem, setProblem] = useState("");
  const [sent, setSent] = useState<{ note: Sent; of: unknown; shaded: string } | null>(null);

  /** The only moment the drawing is stored: in this tab, on its way to a new or known account. */
  function keep() {
    const stored = keepDrawing(packDrawing({ scene: lesson.scene.id, slices, strokes }));
    if (stored) router.push("/sign-up?next=%2Fboards%2Fkeep");
    else setProblem("Your browser does not let this page keep anything. Save the drawing instead.");
  }
  return (
    <div className="keepsake">
      <div className="keepsake-text">
        <h2 id="closing-title" tabIndex={-1} className="site-h2 outline-none">
          {made ? "You made this." : "Your turn to draw."}
        </h2>
        <p className="mt-4 text-[1.0625rem] leading-relaxed text-text-2 sm:text-[1.1875rem]">
          {made
            ? "Make it your first whiteboard. Or send it: they watch it draw itself, then add to it."
            : "The board is still open. Pick up the pen."}
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          {made ? (
            <>
              <button
                type="button"
                className="site-button site-button-lg max-sm:w-full"
                onClick={keep}
              >
                Keep as a whiteboard
              </button>
              <button
                type="button"
                className="site-button site-button-lg site-button-quiet max-sm:w-full"
                onClick={() =>
                  sendLink({
                    scene: lesson.scene.id,
                    slices,
                    strokes,
                  }).then((note) => setSent({ note, of: strokes, shaded: slices.join() }))
                }
              >
                Send it to someone
              </button>
              <button
                type="button"
                className="site-button site-button-lg site-button-quiet max-sm:w-full"
                onClick={() =>
                  savePicture(lesson.scene, slices, strokes).then((ok) =>
                    setProblem(ok ? "" : NO_PICTURE),
                  )
                }
              >
                Save drawing
              </button>
            </>
          ) : (
            <Link href="/sign-up?for=meeting" className="site-button site-button-lg max-sm:w-full">
              Start a meeting
            </Link>
          )}
        </div>
        <SentNote
          sent={made && sent?.of === strokes && sent.shaded === slices.join() ? sent.note : null}
        />
        <p role="status" className="min-h-5 text-sm text-danger">
          {made ? problem : ""}
        </p>
      </div>
      <div className="keepsake-frame">
        <div className="keepsake-board">
          <Drawing
            scene={lesson.scene}
            slices={slices}
            strokes={strokes}
            drawHere={!touched}
            interactive={{
              tool,
              onSlice: (i) => lesson.shade(i, slices),
              onStroke: (points) => lesson.draw(points, slices),
            }}
          />
        </div>
        <div className="mt-2">
          <BoardTools first="pen" />
        </div>
      </div>
    </div>
  );
}
