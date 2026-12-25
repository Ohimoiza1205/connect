"use client";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { useEffect, useEffectEvent, useRef } from "react";
import { ToolIcon } from "./icons";

const apple = () => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.userAgent);

const GROUPS: [string, [string, string][]][] = [
  [
    "Tools",
    [
      ["Pen", "P"],
      ["Select", "V"],
      ["Move around", "H"],
      ["Text", "T"],
      ["Rectangle", "R"],
      ["Circle", "O"],
      ["Diamond", "D"],
      ["Arrow", "A"],
      ["Line", "L"],
      ["Eraser", "E"],
      ["Laser pointer", "K"],
    ],
  ],
  [
    "Change",
    [
      ["Undo", "Ctrl Z"],
      ["Redo", "Ctrl Shift Z"],
      ["Copy", "Ctrl C"],
      ["Paste", "Ctrl V"],
      ["Duplicate", "Ctrl D"],
      ["Group", "Ctrl G"],
      ["Select all", "Ctrl A"],
      ["Delete", "Delete"],
    ],
  ],
  [
    "Look",
    [
      ["Closer", "Ctrl +"],
      ["Further away", "Ctrl -"],
      ["See everything", "Shift 1"],
      ["Move around", "Space and drag"],
      ["Find words", "Ctrl F"],
    ],
  ],
];

/** Takes the place of the drawing library's own help, which is about another product. */
export function Shortcuts({ api, onClose }: { api: ExcalidrawImperativeAPI; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const closed = useEffectEvent(onClose);
  useEffect(() => {
    api.updateScene({ appState: { openDialog: null } });
    const el = box.current;
    el?.showModal();
    // Letters pressed here must not pick a tool behind it.
    const stop = (e: KeyboardEvent) => e.stopPropagation();
    const ended = () => closed();
    el?.addEventListener("keydown", stop);
    el?.addEventListener("close", ended);
    return () => {
      el?.removeEventListener("keydown", stop);
      el?.removeEventListener("close", ended);
    };
  }, [api]);
  const mac = apple();
  return (
    <dialog
      ref={box}
      aria-labelledby="shortcuts-h"
      onClick={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
      className="dialog m-auto w-[min(56rem,calc(100%-2rem))] rounded-xl border border-border bg-raised p-0 text-text"
    >
      <div className="p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="shortcuts-h" className="text-lg font-semibold tracking-tight">
            Keyboard shortcuts
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={() => box.current?.close()}
            className="-mr-2 grid size-11 place-items-center rounded-md hover:bg-surface"
          >
            <ToolIcon name="close" size={20} />
          </button>
        </div>
        <div className="grid gap-x-10 gap-y-6 sm:grid-cols-3">
          {GROUPS.map(([name, rows]) => (
            <section key={name} aria-label={name}>
              <h3 className="mb-1 font-medium text-text-2">{name}</h3>
              <dl>
                {rows.map(([what, keys]) => (
                  <div key={what} className="flex min-h-9 items-center justify-between gap-3">
                    <dt>{what}</dt>
                    <dd className="flex gap-1 whitespace-nowrap">
                      {keys === "Space and drag" ? (
                        <kbd className={KEY}>{keys}</kbd>
                      ) : (
                        keys.split(" ").map((k) => (
                          <kbd key={k} className={KEY}>
                            {k === "Ctrl" && mac ? "⌘" : k}
                          </kbd>
                        ))
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </div>
    </dialog>
  );
}
const KEY =
  "inline-grid min-h-7 min-w-7 place-items-center rounded-md border border-border bg-surface px-1.5 font-sans text-sm";
