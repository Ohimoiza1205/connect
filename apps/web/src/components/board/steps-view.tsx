"use client";
import { Excalidraw, MainMenu } from "@excalidraw/excalidraw";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { BinaryFiles, ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { isGround, stepTime, stepsOf, writtenSoFar, type Mark } from "@/lib/steps";
import { hearLetters } from "./letters";
import { goTo, lookAt } from "./view";

/**
 * A worked example that is written again, one step for each press, in the hand of whoever wrote
 * it (D-071). It is a drawing of its own over the board: nothing here is shared or kept, and
 * nobody is told that it was looked at.
 */
export default function StepsView({
  elements,
  files,
  onClose,
}: {
  elements: readonly ExcalidrawElement[];
  files: BinaryFiles;
  onClose: () => void;
}) {
  const [steps] = useState(() => stepsOf(elements as unknown as Mark[]));
  const [at, setAt] = useState(0);
  /** Counts up to write the same step once more. */
  const [turn, setTurn] = useState(0);
  const [api, setApi] = useState<ExcalidrawImperativeAPI | null>(null);
  const next = useRef<HTMLButtonElement>(null);

  const close = useEffectEvent(onClose);
  useEffect(() => {
    const opener = document.activeElement;
    next.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () => {
      window.removeEventListener("keydown", onKey, { capture: true });
      // Its button is back a moment later.
      setTimeout(() => {
        const back = document.querySelector<HTMLElement>("[data-steps-button]");
        (back ?? (opener instanceof HTMLElement ? opener : null))?.focus();
      });
    };
  }, []);

  useEffect(() => (api ? hearLetters(api) : undefined), [api]);
  // Where it all is, as when the board itself opens.
  useEffect(() => {
    if (!api) return;
    const f = requestAnimationFrame(() => {
      const place = lookAt(elements, api.getAppState());
      if (place) goTo(api, place);
      else api.scrollToContent(elements, { fitToContent: true });
    });
    return () => cancelAnimationFrame(f);
  }, [api, elements]);

  useEffect(() => {
    if (!api) return;
    const step = new Set(steps[at]);
    const before = new Set(steps.slice(0, at).flat());
    const now = elements.filter((e) => step.has(e.id));
    const show = (part: number) => {
      const written = new Map(
        writtenSoFar(now as unknown as Mark[], part).map((m) => [m.id, m] as const),
      );
      api.updateScene({
        // In the order of the board, so that what covers something goes on covering it.
        elements: elements.flatMap((e) => {
          if (before.has(e.id) || isGround(e as unknown as Mark)) return [e];
          const m = written.get(e.id);
          return m ? [m as unknown as ExcalidrawElement] : [];
        }),
      });
    };
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const time = stepTime(now as unknown as Mark[]);
    let frame = 0;
    let start = 0;
    const draw = (t: number) => {
      start ||= t;
      const part = still ? 1 : Math.min(1, (t - start) / time);
      show(part);
      if (part < 1) frame = requestAnimationFrame(draw);
    };
    // The first frame belongs to the view, which finds its place.
    frame = requestAnimationFrame(() => {
      show(0);
      if (now.length > 0) keepInView(api, now, still);
      frame = requestAnimationFrame(draw);
    });
    return () => cancelAnimationFrame(frame);
  }, [api, at, turn, steps, elements]);

  const last = at === steps.length - 1;
  return (
    <section
      aria-label="Step by step"
      data-board-canvas
      data-steps={at + 1}
      className="absolute inset-0 z-20 flex flex-col bg-white"
    >
      <div className="min-h-0 flex-1 [&_.App-bottom-bar]:hidden! [&_.layer-ui\\_\\_wrapper]:hidden">
        <Excalidraw
          excalidrawAPI={setApi}
          viewModeEnabled
          aiEnabled={false}
          langCode="en"
          initialData={{ files }}
        >
          <MainMenu />
        </Excalidraw>
      </div>
      <div className="flex flex-wrap items-center gap-2.5 border-t border-border-subtle px-4 py-3 max-sm:[&>button]:grow max-sm:[&>button]:px-3">
        <p role="status" className="mr-auto font-medium tabular-nums max-sm:basis-full">
          Step {at + 1} of {steps.length}
        </p>
        <Button variant="secondary" size="lg" onClick={onClose}>
          Show all
        </Button>
        <Button variant="secondary" size="lg" onClick={() => setTurn((n) => n + 1)}>
          Once more
        </Button>
        <Button ref={next} size="lg" onClick={() => (last ? onClose() : setAt(at + 1))}>
          {last ? "Done" : "Next step"}
        </Button>
      </div>
    </section>
  );
}

/** Goes to a step that would be written outside the screen, or too small to read. */
function keepInView(api: ExcalidrawImperativeAPI, step: ExcalidrawElement[], still: boolean) {
  const v = api.getAppState();
  const zoom = v.zoom.value;
  const left = -v.scrollX;
  const top = -v.scrollY;
  const seen = step.every(
    (e) =>
      e.x >= left &&
      e.y >= top &&
      e.x + e.width <= left + v.width / zoom &&
      e.y + e.height <= top + v.height / zoom,
  );
  if (!seen || zoom < 0.4)
    api.scrollToContent(step, { fitToContent: true, animate: !still, duration: 250 });
}
