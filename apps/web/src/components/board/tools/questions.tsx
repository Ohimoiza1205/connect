"use client";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { useState } from "react";
import { exerciseSlides } from "@/lib/board/exercises";
import { PracticePicker } from "../practice-picker";
import { addLesson } from "./lesson";

/** Practice questions on slides, with the answers covered (D-095). */
export function Questions({ api, close }: { api: ExcalidrawImperativeAPI; close: () => void }) {
  const [failed, setFailed] = useState(false);
  return (
    <PracticePicker
      add="Add to whiteboard"
      onAdd={(topic, list) =>
        void addLesson(api, exerciseSlides(topic, list)).then(close, () => setFailed(true))
      }
      problem={failed ? "Something went wrong. Check your connection and try again." : undefined}
    />
  );
}
