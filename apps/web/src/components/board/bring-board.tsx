"use client";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { useRef, useState } from "react";
import { importedPlace } from "./import-file";
import type { WhiteboardHandle } from "./types";
import { goTo, lookAt } from "./view";

type Choice = { id: string; title: string };

/** Puts a whiteboard that was made before on this one, beside what is there. The first stays as it is. */
async function bring(h: WhiteboardHandle, id: string): Promise<string | null> {
  const res = await fetch(`/api/boards/${id}/state`, { cache: "no-store" }).catch(() => null);
  if (!res?.ok) return "That whiteboard could not be opened. Try again.";
  const { elements, files } = h.elementsOf(new Uint8Array(await res.arrayBuffer()));
  const drawn = elements.filter((e) => !e.isDeleted);
  if (drawn.length === 0) return "There is nothing on that whiteboard.";
  const here = h.api.getSceneElements();
  const ids = new Set(here.map((e) => e.id));
  if (drawn.some((e) => ids.has(e.id))) return "It is on this whiteboard already.";
  const left = Math.min(...drawn.map((e) => Math.min(e.x, e.x + e.width)));
  const top = Math.min(...drawn.map((e) => Math.min(e.y, e.y + e.height)));
  const { x, y } = importedPlace(here);
  const placed = drawn.map((e) => ({ ...e, x: e.x - left + x, y: e.y - top + y }));
  h.api.addFiles(Object.values(files));
  h.api.updateScene({ elements: [...here, ...placed] as ExcalidrawElement[] });
  const place = lookAt(placed, h.api.getAppState());
  if (place) goTo(h.api, place);
  else h.api.scrollToContent(placed, { fitToContent: true });
  return null;
}

/** "Your whiteboards" in a call: the one that was prepared the evening before. */
export function BringBoard({
  board,
  onOpen,
  onSay,
  className,
}: {
  board: () => WhiteboardHandle | null;
  onOpen: () => void;
  onSay: (text: string) => void;
  className?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [list, setList] = useState<Choice[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  async function open() {
    onOpen();
    setProblem(null);
    dialog.current?.showModal();
    const res = await fetch("/api/boards", { cache: "no-store" }).catch(() => null);
    if (res?.ok) setList(((await res.json()) as { boards: Choice[] }).boards);
    else setProblem("Your whiteboards could not be loaded. Close this and try again.");
  }

  async function choose(b: Choice) {
    const h = board();
    if (!h || busy) return;
    setBusy(b.id);
    setProblem(null);
    const said = await bring(h, b.id).catch(() => "That did not work. Try again.");
    setBusy(null);
    if (said) return setProblem(said);
    dialog.current?.close();
    onSay(`Added ${b.title}. The one in your whiteboards stays as it is.`);
  }

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => void open()}
        className={className}
      >
        Your whiteboards
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="bring-h"
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
        className="dialog m-auto w-[min(28rem,calc(100%-2rem))] rounded-xl border border-border bg-raised p-6 text-base text-text"
      >
        <h2 id="bring-h" className="text-lg font-semibold tracking-tight">
          Use one of your whiteboards
        </h2>
        <p className="mt-1 text-text-2">A copy goes on this one, for everybody in the call.</p>
        {problem ? (
          <p role="alert" className="mt-3 text-danger">
            {problem}
          </p>
        ) : null}
        {list?.length === 0 ? <p className="mt-4">You have no whiteboards yet.</p> : null}
        {list && list.length > 0 ? (
          <ul className="mt-4 max-h-[50vh] divide-y divide-border-subtle overflow-y-auto border-y border-border-subtle">
            {list.map((b) => (
              <li key={b.id}>
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => void choose(b)}
                  className="min-h-12 w-full px-2 text-left font-medium wrap-anywhere hover:bg-surface"
                >
                  {b.title}
                </button>
              </li>
            ))}
          </ul>
        ) : list || problem ? null : (
          <p role="status" className="mt-4 text-text-2">
            Loading
          </p>
        )}
        <button
          type="button"
          onClick={() => dialog.current?.close()}
          className="mt-5 h-11 rounded-md border border-border-strong px-4 font-medium hover:bg-surface"
        >
          Close
        </button>
      </dialog>
    </>
  );
}
