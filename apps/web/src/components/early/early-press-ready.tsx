"use client";

import { useEffect } from "react";
import type { Early } from "./watch";

/** After this long a press is no longer what the person wants. */
const TOO_LATE = 30_000;

/** React has reached this element: parts of a page that load later come alive later. */
const alive = (el: Element) => Object.keys(el).some((k) => k.startsWith("__reactProps"));

export function EarlyPressReady() {
  useEffect(() => {
    const w = window as Window & { __early?: Early };
    const early = w.__early;
    if (!early) return;
    delete w.__early;
    early.stop();
    const typed = [...early.typed];
    const press = early.press;
    if (!press && typed.length === 0) return;
    const needed = [...typed, ...(press ? [press.el] : [])];
    const done = () => (press?.by ?? press?.el)?.removeAttribute("data-early");
    const started = Date.now();
    const timer = window.setInterval(() => {
      const waiting = needed.some((el) => el.isConnected && !alive(el));
      if (waiting && Date.now() - started < 10_000) return;
      window.clearInterval(timer);
      for (const field of typed) if (field.isConnected) tell(field);
      done();
      if (!press?.el.isConnected || Date.now() - press.at > TOO_LATE) return;
      // After the page has taken in what was typed.
      window.setTimeout(() => {
        if (press.el instanceof HTMLFormElement)
          press.el.requestSubmit(press.by?.isConnected ? press.by : null);
        else press.el.click();
      }, 0);
    }, 50);
    return () => {
      window.clearInterval(timer);
      done();
    };
  }, []);
  return null;
}

/** React compares a field with the last value it knows, so that is set back first. */
function tell(field: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement) {
  const known = (field as { _valueTracker?: { setValue(v: string): void } })._valueTracker;
  if (field instanceof HTMLSelectElement || field.type === "checkbox" || field.type === "radio") {
    field.dispatchEvent(new Event("change", { bubbles: true }));
    return;
  }
  known?.setValue("");
  field.dispatchEvent(new Event("input", { bubbles: true }));
}
