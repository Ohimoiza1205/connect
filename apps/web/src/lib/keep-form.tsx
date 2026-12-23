"use client";
import { createContext, useContext, useEffect, useRef, useState } from "react";

/** The same prefix as other drafts, so signing out clears these too (see forgetDrafts). */
const PREFIX = "connect.draft:form:";
const KEEP_MS = 7 * 86_400_000;
/** Tells a part of the form that keeps its own state what was in it. */
export const KEPT = "connect:kept";

type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
export type Values = Record<string, string | boolean | string[]>;
type Kept = { at: number; values: Values };

/** The last answer of the form around it, for KeepForm: a refused form was not sent. */
export const FormAnswer = createContext<unknown>(null);

const isRadio = (f: Field) => f instanceof HTMLInputElement && f.type === "radio";
const isBox = (f: Field) => f instanceof HTMLInputElement && f.type === "checkbox";

const SEEN = "connectSeen";
/** Whether this step of the way back was here before: a reload, or Back. */
function seenBefore() {
  const state = window.history.state as Record<string, unknown> | null;
  if (state?.[SEEN]) return true;
  window.history.replaceState({ ...state, [SEEN]: true }, "");
  return false;
}

/** Only what a person writes or chooses. Files and passcodes are never kept. */
const fieldsOf = (form: HTMLFormElement) =>
  [...form.elements].filter(
    (el): el is Field =>
      (el instanceof HTMLTextAreaElement ||
        el instanceof HTMLSelectElement ||
        (el instanceof HTMLInputElement &&
          ["text", "date", "time", "checkbox", "radio"].includes(el.type))) &&
      Boolean(el.name) &&
      el.name !== "passcode",
  );

/** Hidden fields that stand for something chosen, marked by the part that owns them. */
const listsOf = (form: HTMLFormElement) => {
  const lists: Record<string, string[]> = {};
  for (const box of form.querySelectorAll<HTMLElement>("[data-keep-lists]"))
    for (const name of box.dataset.keepLists!.split(" "))
      lists[name] = [...box.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`)].map(
        (i) => i.value,
      );
  return lists;
};

/** As if the person had done it, so that everything that listens to the field hears of it. */
function put(f: Field, v: string | boolean) {
  if (typeof v === "boolean" || isRadio(f)) {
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
export function KeepForm({
  id,
  me,
  also,
  answer,
  fresh = "",
}: {
  id: string;
  /** Whose words they are: someone else in the same tab must not see them. */
  me: string;
  /** What has to be done again, in words. */
  also?: string;
  /** Changes when the server answered with a problem. */
  answer?: unknown;
  /** Names of fields that were just chosen elsewhere and stay as they are, or "*" for all. */
  fresh?: string;
}) {
  const key = `${me}:${id}`;
  const mark = useRef<HTMLParagraphElement>(null);
  const sent = useRef(false);
  const [back, setBack] = useState(false);
  const around = useContext(FormAnswer);
  // An answer while the form is still here: it was refused, and nothing is forgotten.
  useEffect(() => {
    sent.current = false;
  }, [around, answer]);
  useEffect(() => {
    const form = mark.current?.closest("form");
    if (!form) return;
    let changed = false;
    const seen = fresh !== "" && seenBefore();
    const keep = () => {
      sent.current = false;
      const values: Values = listsOf(form);
      for (const f of fieldsOf(form)) {
        if (isBox(f)) values[f.name] = (f as HTMLInputElement).checked;
        else if (!isRadio(f) || (f as HTMLInputElement).checked) values[f.name] = f.value;
      }
      try {
        sessionStorage.setItem(PREFIX + key, JSON.stringify({ at: Date.now(), values }));
      } catch {
        // Full or switched off.
      }
    };
    const fill = () => {
      // Filled in already by what they asked for: that is what is kept from now on.
      if (fresh === "*") return keep();
      const kept = read(key);
      if (!kept) return;
      // Changed by hand since it was chosen: then that is what they want.
      const skip = seen ? [] : fresh.split(" ");
      for (const f of fieldsOf(form)) {
        const v = kept.values[f.name];
        if (v === undefined || Array.isArray(v) || skip.includes(f.name)) continue;
        const on = (f as HTMLInputElement).checked;
        if (isRadio(f) ? on || f.value !== v : (isBox(f) ? on : f.value) === v) continue;
        put(f, v);
        changed = true;
      }
      const lists = listsOf(form);
      if (Object.keys(lists).some((n) => String(kept.values[n] ?? "") !== String(lists[n]))) {
        form.dispatchEvent(new CustomEvent<Values>(KEPT, { detail: kept.values }));
        changed = true;
      }
      if (changed) setBack(true);
    };
    const onSubmit = () => {
      sent.current = true;
    };
    form.addEventListener("submit", onSubmit);
    // The other parts of the form have to be listening first.
    let stopped = false;
    queueMicrotask(() => {
      if (stopped) return;
      fill();
      form.addEventListener("input", keep);
      form.addEventListener("change", keep);
    });
    return () => {
      stopped = true;
      form.removeEventListener("input", keep);
      form.removeEventListener("change", keep);
      form.removeEventListener("submit", onSubmit);
      // Sent, and the page went on: it arrived.
      if (sent.current) forget(key);
    };
  }, [key, fresh]);
  return (
    <p ref={mark} role="status" className={back ? "text-text-2" : "sr-only"}>
      {back ? (
        <>
          We kept what you wrote.{also ? ` ${also}` : ""}{" "}
          <button
            type="button"
            onClick={() => {
              forget(key);
              window.location.reload();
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
