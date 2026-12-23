"use client";

import Link from "next/link";
import { useState } from "react";
import { Drawing } from "./drawing";
import { savePicture } from "./save-picture";
import { useFinishedDrawing, useLesson } from "./state";

/** The end of the page: the visitor's own drawing, to keep (D-044). */
export function Keepsake() {
  const { scene, slices, strokes, touched } = { ...useLesson(), ...useFinishedDrawing() };
  const [failed, setFailed] = useState(false);
  return (
    <div className="keepsake">
      <div className="keepsake-board">
        <Drawing scene={scene} slices={slices} strokes={strokes} />
      </div>
      <div>
        <h2 id="closing-title" className="site-h2">
          {touched ? "You made this." : "Your turn to draw."}
        </h2>
        <p className="mt-4 text-[1.0625rem] leading-relaxed text-text-2 sm:text-[1.1875rem]">
          {touched
            ? "It never left this page. Keep it, or start something new with someone you know."
            : "Start a call, open the board, and hand someone the pen."}
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/sign-up" className="site-button site-button-lg max-sm:w-full">
            Start a meeting
          </Link>
          {touched ? (
            <button
              type="button"
              className="site-button site-button-lg site-button-quiet max-sm:w-full"
              onClick={() => savePicture(scene, slices, strokes).then((ok) => setFailed(!ok))}
            >
              Save drawing
            </button>
          ) : null}
        </div>
        <p role="status" className="mt-3 min-h-5 text-sm text-danger">
          {failed ? "Your browser could not make the picture. A screenshot works too." : ""}
        </p>
      </div>
    </div>
  );
}
