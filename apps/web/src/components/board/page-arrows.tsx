"use client";
import { AppIcon } from "@/components/app/icons";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { useEffect, useState } from "react";
import type { Live } from "./tools/live";
import { firstName } from "@/lib/names";
import { useDrawn, usePeople } from "./tools/use-live";
import { goTo, lookAtPage, pageInView, pagesOf } from "./view";

/** The room that the colours take beside the drawing, where they stand there. */
export const panelRoom = (width: number, readOnly: boolean) =>
  readOnly || width < 1000 ? undefined : 232;

/**
 * "Page 2 of 4" with a way to the one before and the one after, on boards with several pages. Who
 * leads tells which page they have before them, and everyone else can go there.
 */
export function PageArrows({
  api,
  live,
  lead,
  readOnly,
}: {
  api: ExcalidrawImperativeAPI;
  live: Live;
  lead: boolean;
  readOnly: boolean;
}) {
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

  const mine = lead && at.of > 1 ? at.page : null;
  useEffect(() => {
    if (lead) live.mine("page", mine);
  }, [live, lead, mine]);
  const people = usePeople(live);
  const following = useDrawn(api, () => api.getAppState().userToFollow !== null);
  const other = lead || following ? undefined : people.find((p) => !p.me && p.page !== null);

  if (at.of < 2) return null;
  const elsewhere =
    other && other.page! < at.of && other.page !== at.page
      ? { name: firstName(other.name), page: other.page! }
      : null;
  const go = (to: number) => {
    const page = pagesOf(api.getSceneElements())[to];
    const v = api.getAppState();
    if (page) goTo(api, lookAtPage(page, v, panelRoom(v.width, readOnly), true, readOnly));
  };
  const button =
    "grid size-11 place-items-center rounded-md hover:bg-surface-2 aria-disabled:text-text-3 aria-disabled:hover:bg-transparent";
  return (
    <nav
      aria-label="Pages"
      data-board-pages
      className="absolute z-10 flex flex-wrap items-center justify-center rounded-lg border border-border bg-surface text-sm text-text shadow-sm"
    >
      {elsewhere ? (
        <button
          type="button"
          onClick={() => go(elsewhere.page)}
          className="h-11 max-w-60 basis-full truncate rounded-md px-3 font-medium text-accent hover:bg-surface-2"
        >
          {elsewhere.name} is on page {elsewhere.page + 1}
        </button>
      ) : null}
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
