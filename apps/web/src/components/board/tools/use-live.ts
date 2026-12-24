"use client";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { useEffect, useState, useSyncExternalStore } from "react";
import type { Live } from "./live";

export const useLiveState = (live: Live) =>
  useSyncExternalStore(live.subscribe, live.state, live.state);
export const usePeople = (live: Live) =>
  useSyncExternalStore(live.subscribe, live.people, live.people);

/** Something read from the drawing, again after every change. Compared as text, so keep it small. */
export function useDrawn<T>(api: ExcalidrawImperativeAPI, read: () => T, whileOn = true): T {
  const [value, setValue] = useState(() => ({ key: "", value: read() }));
  useEffect(() => {
    if (!whileOn) return;
    let frame = 0;
    const look = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const next = read();
        const key = JSON.stringify(next);
        setValue((was) => (was.key === key ? was : { key, value: next }));
      });
    };
    look();
    const stops = [api.onChange(look), api.onScrollChange(look)];
    return () => {
      cancelAnimationFrame(frame);
      stops.forEach((s) => s());
    };
    // `read` is a new function each time and always reads the same thing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, whileOn]);
  return value.value;
}
