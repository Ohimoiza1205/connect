"use client";

import { useId, useRef, useState } from "react";
import { dayWord } from "@/lib/relative-time";
import { todoFrom } from "@/lib/todo-line";
import { AutoVideo } from "./auto-video";
import { clips } from "./media";
import { PauseButton } from "./pause-button";
import { You } from "./you";

/*
 * Notes that become to-dos (D-044, D-047). It reads the sentence with the same code as the app
 * (lib/todo-line.ts), on this device, so any sentence works and not only the examples.
 */

const PEOPLE = [
  { id: "sam", name: "Sam", clip: clips.sam },
  { id: "ana", name: "Ana", clip: clips.ana },
  { id: "you", name: "You", clip: null },
];
const EXAMPLES = [
  "Sam will bring the cake by Friday",
  "I'll call the school tomorrow",
  "Ana should send the photos",
];
/** Newest first, and few enough that the page keeps its shape. */
const KEEP = 3;

type Item = { key: number; who: string; text: string; day: string | null; done: boolean };

const localNow = () => {
  const d = new Date();
  const two = (n: number) => String(n).padStart(2, "0");
  return {
    date: `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`,
    time: `${two(d.getHours())}:${two(d.getMinutes())}`,
  };
};

const noon = (day: string) => new Date(`${day}T12:00:00Z`);
const sayDay = (day: string) => dayWord(noon(day), noon(localNow().date), "UTC");

export function TodoDemo() {
  const [line, setLine] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [said, setSaid] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const count = useRef(0);
  const id = useId();

  const heard = line.trim() ? todoFrom(line, PEOPLE, "you", localNow()) : null;
  // The tile lights up as soon as a name and "will" are there, before the sentence is finished.
  const target =
    heard?.ownerId ??
    (line.trim() ? todoFrom(`${line.trim()} x`, PEOPLE, "you", localNow())?.ownerId : undefined);

  function add() {
    const words = line.trim();
    if (!words) {
      field.current?.focus();
      return;
    }
    setLine("");
    field.current?.focus({ preventScroll: true });
    if (!heard) {
      setNote(words);
      setSaid("Saved as a note for everyone.");
      return;
    }
    const day = heard.dueOn ? sayDay(heard.dueOn) : null;
    const who = PEOPLE.find((p) => p.id === heard.ownerId)!;
    setItems((all) => [
      { key: ++count.current, who: who.id, text: heard.text, day, done: false },
      ...all,
    ]);
    setSaid(`To-do for ${who.name}: ${heard.text}${day ? `, by ${day}` : ""}.`);
  }

  const hint = !line.trim()
    ? null
    : heard
      ? `To-do for ${PEOPLE.find((p) => p.id === heard.ownerId)!.name}${
          heard.dueOn ? `, by ${sayDay(heard.dueOn)}` : ""
        }`
      : target
        ? null
        : "A note for everyone";

  return (
    <figure className="demo todo">
      <form
        className="todo-form"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <label htmlFor={id} className="font-medium">
          Say who does what
        </label>
        <div className="todo-line">
          <input
            ref={field}
            id={id}
            value={line}
            onChange={(e) => setLine(e.target.value)}
            maxLength={90}
            autoComplete="off"
            aria-describedby={`${id}-hint`}
          />
          <button type="submit" className="site-button">
            Add
          </button>
        </div>
        <div className="todo-under">
          <p id={`${id}-hint`} className="todo-hint">
            {hint ?? (note ? <>Note: {note}</> : null)}
          </p>
          {line.trim() ? null : (
            <ul aria-label="Examples to try">
              {EXAMPLES.map((e) => (
                <li key={e}>
                  <button
                    type="button"
                    onClick={() => {
                      setLine(e);
                      field.current?.focus({ preventScroll: true });
                    }}
                  >
                    {e}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </form>
      <div className="todo-people">
        {PEOPLE.map((p) => (
          <div key={p.id} className="todo-person" data-heard={target === p.id}>
            <div className="todo-face">
              {p.clip ? <AutoVideo clip={p.clip} /> : <You />}
              <span className="stage-name">{p.name}</span>
            </div>
            <ul aria-label={p.id === "you" ? "Your to-dos" : `${p.name}'s to-dos`}>
              {items
                .filter((i) => i.who === p.id)
                .slice(0, KEEP)
                .map((i) => (
                  <li key={i.key}>
                    <label>
                      <input
                        type="checkbox"
                        checked={i.done}
                        onChange={() =>
                          setItems((all) =>
                            all.map((x) => (x.key === i.key ? { ...x, done: !x.done } : x)),
                          )
                        }
                      />
                      <span>
                        <span className="todo-text">{i.text}</span>
                        {i.day ? <span className="todo-day">by {i.day}</span> : null}
                      </span>
                    </label>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="flex items-start justify-between gap-4">
        <figcaption>
          Write one line in a call. Connect works out who and when with plain rules, on your own
          device. The to-do waits on that person&apos;s Home until it is done.
        </figcaption>
        <PauseButton />
      </div>
      <p className="sr-only" aria-live="polite">
        {said}
      </p>
    </figure>
  );
}
