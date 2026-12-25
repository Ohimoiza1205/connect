"use client";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { useEffect, useEffectEvent, useRef } from "react";
import { Button } from "@/components/ui/button";
import { clear } from "./scene";

/** Asks before everything is taken off a whiteboard. */
export function ClearBoard({
  api,
  onClose,
}: {
  api: ExcalidrawImperativeAPI;
  onClose: () => void;
}) {
  const box = useRef<HTMLDialogElement>(null);
  const closed = useEffectEvent(onClose);
  useEffect(() => {
    const el = box.current;
    el?.showModal();
    // Keys pressed here must not reach the board behind it.
    const stop = (e: KeyboardEvent) => e.stopPropagation();
    const ended = () => closed();
    el?.addEventListener("keydown", stop);
    el?.addEventListener("close", ended);
    return () => {
      el?.removeEventListener("keydown", stop);
      el?.removeEventListener("close", ended);
    };
  }, []);
  return (
    <dialog
      ref={box}
      aria-labelledby="clear-h"
      onClick={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
      className="dialog m-auto w-[min(24rem,calc(100%-2rem))] rounded-xl border border-border bg-raised p-6 text-text"
    >
      <h2 id="clear-h" className="text-lg font-semibold tracking-tight">
        Clear the whole whiteboard?
      </h2>
      <p className="mt-2 text-text-2">Everything goes, for everyone. Undo brings it back.</p>
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <Button variant="secondary" autoFocus onClick={() => box.current?.close()}>
          Cancel
        </Button>
        <Button
          variant="danger"
          onClick={() => {
            clear(api);
            box.current?.close();
          }}
        >
          Clear
        </Button>
      </div>
    </dialog>
  );
}
