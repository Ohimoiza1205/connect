"use client";
import { AppIcon } from "@/components/app/icons";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { useEffect, useState } from "react";
import { goTo, lookAtPage, pageInView, pagesOf } from "./view";

/** The room that the colours take beside the drawing, where they stand there. */
export const panelRoom = (width: number, readOnly: boolean) =>
  readOnly || width < 1000 ? undefined : 232;

/** "Page 2 of 4" with a way to the one before and the one after, on boards with several pages. */
export function PageArrows({ api, readOnly }: { api: ExcalidrawImperativeAPI; readOnly: boolean }) {
  const [at, setAt] = useState({ page: 0, of: 0 });
  useEffect(() => {
    const look = () => {
      const pages = pagesOf(api.getSceneElements());
      const page = pages.length > 1 ? pageInView(pages, api.getAppState()) : 0;
      setAt((was) =>
        was.page === page && was.of === pages.length ? was : { page, of: pages.length },
      );
    };
    look();
    const stops = [api.onChange(look), api.onScrollChange(look)];
    return () => stops.forEach((stop) => stop());
  }, [api]);

  if (at.of < 2) return null;
  const go = (to: number) => {
    const page = pagesOf(api.getSceneElements())[to];
    const v = api.getAppState();
    if (page) goTo(api, lookAtPage(page, v, panelRoom(v.width, readOnly), true));
  };
  const button =
    "grid size-11 place-items-center rounded-md hover:bg-surface-2 aria-disabled:text-text-3 aria-disabled:hover:bg-transparent";
  return (
    <nav
      aria-label="Pages"
      data-board-pages
      className="absolute z-10 flex items-center rounded-lg border border-border bg-surface text-sm text-text shadow-sm"
    >
      <button
        type="button"
        className={button}
        aria-label="Page before"
        aria-disabled={at.page === 0}
        onClick={() => go(at.page - 1)}
      >
        <AppIcon name="chevronLeft" className="size-5 rotate-90" />
      </button>
      <span aria-live="polite" className="px-1 whitespace-nowrap tabular-nums">
        Page {at.page + 1} of {at.of}
      </span>
      <button
        type="button"
        className={button}
        aria-label="Next page"
        aria-disabled={at.page === at.of - 1}
        onClick={() => go(at.page + 1)}
      >
        <AppIcon name="chevronRight" className="size-5 rotate-90" />
      </button>
    </nav>
  );
}
