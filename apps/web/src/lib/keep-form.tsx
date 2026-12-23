"use client";
import { useEffect, useRef, useState } from "react";

/** The same prefix as other drafts, so signing out clears these too (see forgetDrafts). */
const PREFIX = "connect.draft:form:";
const KEEP_MS = 7 * 86_400_000;

type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
type Kept = { at: number; values: Record<string, string | boolean> };

/** Only what a person writes or chooses. Files, passcodes and hidden fields are never kept. */
const fieldsOf = (form: HTMLFormElement) =>
  [...form.elements].filter(
    (el): el is Field =>
      (el instanceof HTMLTextAreaElement ||
        el instanceof HTMLSelectElement ||
        (el instanceof HTMLInputElement &&
          ["text", "date", "time", "checkbox"].includes(el.type))) &&
      Boolean(el.name) &&
      el.name !== "passcode",
  );

/** As if the person had done it, so that everything that listens to the field hears of it. */
function put(f: Field, v: string | boolean) {
  if (typeof v === "boolean") {
    f.click();
    return;
  }
  // React overrides `value` on the element itself, and hears nothing when that one is set.
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(f), "value")?.set?.call(f, v);
  f.dispatchEvent(
    new Event(f instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }),
  );
}

const read = (key: string): Kept | null => {
  try {
    const kept = JSON.parse(sessionStorage.getItem(PREFIX + key) ?? "null") as Kept | null;
    return kept && Date.now() - kept.at < KEEP_MS ? kept : null;
  } catch {
    return null;
  }
};
const forget = (key: string) => {
  try {
    sessionStorage.removeItem(PREFIX + key);
  } catch {
    // Storage is switched off.
  }
};

/**
 * Put inside a form that makes something new: what was filled in is still there after a reload,
 * a look at another page, or a phone that ran out of memory while its camera was open. It is gone
 * once the form was sent.
 */
export function KeepForm({ id, also }: { id: string; also?: string }) {
  const mark = useRef<HTMLParagraphElement>(null);
  const [back, setBack] = useState(false);
  useEffect(() => {
    const form = mark.current?.closest("form");
    if (!form) return;
    const kept = read(id);
    if (kept) {
      let changed = false;
      for (const f of fieldsOf(form)) {
        const v = kept.values[f.name];
        if (v === undefined) continue;
        const now = f instanceof HTMLInputElement && f.type === "checkbox" ? f.checked : f.value;
        if (now === v) continue;
        put(f, v);
        changed = true;
      }
      if (changed) {
        // The server cannot know these words, so they arrive after the first drawing.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setBack(true);
      }
    }
    let sent = false;
    const keep = () => {
      sent = false;
      const values: Kept["values"] = {};
      for (const f of fieldsOf(form))
        values[f.name] =
          f instanceof HTMLInputElement && f.type === "checkbox" ? f.checked : f.value;
      try {
        sessionStorage.setItem(PREFIX + id, JSON.stringify({ at: Date.now(), values }));
      } catch {
        // Full or switched off.
      }
    };
    const onSubmit = () => {
      sent = true;
    };
    form.addEventListener("input", keep);
    form.addEventListener("submit", onSubmit);
    return () => {
      form.removeEventListener("input", keep);
      form.removeEventListener("submit", onSubmit);
      // Sent, and the page went on: it arrived. Refused, the form is still here.
      if (sent) forget(id);
    };
  }, [id]);
  return (
    <p ref={mark} role="status" className={back ? "text-text-2" : "sr-only"}>
      {back ? (
        <>
          We kept what you wrote.{also ? ` ${also}` : ""}{" "}
          <button
            type="button"
            onClick={() => {
              forget(id);
              mark.current?.closest("form")?.reset();
              setBack(false);
            }}
            className="min-h-11 font-medium text-accent hover:underline"
          >
            Start again
          </button>
        </>
      ) : null}
    </p>
  );
}
