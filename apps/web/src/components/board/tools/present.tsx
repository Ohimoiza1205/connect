"use client";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { AppIcon } from "@/components/app/icons";
import { Button } from "@/components/ui/button";
import { goTo, pageInView, pagesOf } from "../view";
import type { Live } from "./live";
import { wholeBoard } from "./output";
import type { Box } from "./scene";

const BAR = 72;

/** All of a slide, as large as it goes above the bar. */
export function fitSlide(p: Box, v: { width: number; height: number }) {
  const zoom = Math.max(
    0.1,
    Math.min(30, (v.width - 24) / p.width, (v.height - BAR - 24) / p.height),
  );
  return {
    zoom,
    scrollX: v.width / 2 / zoom - (p.x + p.width / 2),
    scrollY: (v.height - BAR) / 2 / zoom - (p.y + p.height / 2),
  };
}

/** Slide after slide, without the tools, and everybody else follows. */
export function Presenting({
  api,
  live,
  name,
  onEnd,
}: {
  api: ExcalidrawImperativeAPI;
  live: Live;
  name: string;
  onEnd: () => void;
}) {
  const slides = () => {
    const pages: Box[] = pagesOf(api.getSceneElements());
    const all = wholeBoard(api.getSceneElements());
    return pages.length > 0 ? pages : all ? [all] : [];
  };
  const [at, setAt] = useState(() => {
    const pages = slides();
    return { page: Math.max(0, pageInView(pages, api.getAppState())), of: pages.length };
  });
  const next = useRef<HTMLButtonElement>(null);

  const show = (to: number) => {
    const all = slides();
    const page = Math.max(0, Math.min(all.length - 1, to));
    const slide = all[page];
    if (slide) goTo(api, fitSlide(slide, api.getAppState()));
    setAt({ page, of: all.length });
  };
  const end = useEffectEvent(onEnd);
  const move = useEffectEvent((by: number) => show(at.page + by));

  useEffect(() => {
    const root = document.documentElement;
    const before = api.getAppState();
    const tool = before.activeTool.type;
    live.set("lead", { client: live.me, name });
    api.updateScene({ appState: { selectedElementIds: {} } });
    api.setActiveTool({ type: "laser" });
    next.current?.focus();
    // Not every phone can; then it is as large as the page.
    void root.requestFullscreen?.().catch(() => undefined);
    const resized = () => setTimeout(() => move(0), 60);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return end();
      const step = ["ArrowRight", "PageDown"].includes(e.key)
        ? 1
        : ["ArrowLeft", "PageUp"].includes(e.key)
          ? -1
          : 0;
      if (!step) return;
      e.preventDefault();
      e.stopPropagation();
      move(step);
    };
    let full = false;
    const onFull = () => {
      // Escape leaves the full screen before the page hears of it.
      if (full && !document.fullscreenElement) end();
      full = Boolean(document.fullscreenElement);
    };
    resized();
    window.addEventListener("resize", resized);
    window.addEventListener("keydown", onKey, { capture: true });
    document.addEventListener("fullscreenchange", onFull);
    return () => {
      window.removeEventListener("resize", resized);
      window.removeEventListener("keydown", onKey, { capture: true });
      document.removeEventListener("fullscreenchange", onFull);
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
      if (live.state().lead?.client === live.me) live.set("lead", null);
      api.setActiveTool({ type: tool === "freedraw" ? "freedraw" : "selection" });
      goTo(api, { zoom: before.zoom.value, scrollX: before.scrollX, scrollY: before.scrollY });
    };
  }, [api, live, name]);
  return (
    <div
      role="toolbar"
      aria-label="Presenting"
      className="absolute inset-x-0 bottom-0 z-20 flex h-16 items-center justify-center gap-2 border-t border-border-subtle bg-raised px-3 text-text"
    >
      <Button variant="secondary" aria-disabled={at.page === 0} onClick={() => show(at.page - 1)}>
        <AppIcon name="chevronLeft" />
        <span className="max-sm:sr-only">Back</span>
      </Button>
      <span role="status" className="min-w-20 text-center tabular-nums">
        {at.page + 1} of {Math.max(1, at.of)}
      </span>
      <Button
        ref={next}
        aria-disabled={at.page >= at.of - 1}
        onClick={() => show(at.page + 1)}
        className="aria-disabled:opacity-45"
      >
        <span className="max-sm:sr-only">Next</span>
        <AppIcon name="chevronRight" />
      </Button>
      <Button variant="ghost" onClick={onEnd} className="ml-4">
        Stop
      </Button>
    </div>
  );
}
