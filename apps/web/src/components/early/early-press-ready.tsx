"use client";

import { useEffect } from "react";
import type { Early } from "./watch";

type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

/** React has reached this element: parts of a page that load later come alive later. */
const alive = (el: Element) => Object.keys(el).some((k) => k.startsWith("__reactProps"));

/** Carries out what watch.ts noted, each thing as soon as its own part of the page works. */
export function EarlyPressReady() {
  useEffect(() => {
    const early = (window as Window & { __early?: Early }).__early;
    if (!early) return;
    let timer = 0;
    const look = () => {
      for (const [field, wanted] of early.typed) {
        if (field.isConnected && !alive(field)) continue;
        early.typed.delete(field);
        if (field.isConnected) tell(field, wanted);
      }
      const { press } = early;
      if (press && !press.el.isConnected) early.forget();
      // What was typed belongs to the press, so that goes first, and the page takes it in.
      else if (press && early.typed.size === 0 && alive(press.el)) {
        early.forget();
        window.setTimeout(() => {
          if (!press.el.isConnected) return;
          if (press.el instanceof HTMLFormElement)
            press.el.requestSubmit(press.by?.isConnected ? press.by : null);
          else press.el.click();
        }, 0);
      }
      if (early.press || early.typed.size > 0) return;
      window.clearInterval(timer);
      timer = 0;
    };
    const noted = () => {
      if (!timer) timer = window.setInterval(look, 50);
    };
    early.noted = noted;
    if (early.press || early.typed.size > 0) noted();
    return () => {
      window.clearInterval(timer);
      delete early.noted;
    };
  }, []);
  return null;
}

/** React only hears a change that differs from the last value it knows. */
function tell(field: Field, wanted: string | boolean) {
  if (typeof wanted === "boolean") {
    const box = field as HTMLInputElement;
    box.checked = !wanted;
    if (wanted || box.type === "checkbox") box.click();
    return;
  }
  field.value = wanted;
  (field as { _valueTracker?: { setValue(v: string): void } })._valueTracker?.setValue(
    `${wanted} `,
  );
  const kind = field instanceof HTMLSelectElement ? "change" : "input";
  field.dispatchEvent(new Event(kind, { bubbles: true }));
}
