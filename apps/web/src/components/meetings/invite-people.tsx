"use client";
import { useEffect, useEffectEvent, useId, useRef, useState } from "react";
import { KEPT, type Values } from "@/lib/keep-form";
import { Avatar } from "@/components/app/avatar";

export type Pickable = { id: string; name: string };

const EMAIL = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;

/**
 * Who to invite: pick people you know by name, or type any email address. Works by keyboard:
 * arrows move through the names, Enter adds, Backspace in the empty box takes the last one out.
 */
export function InvitePeople({
  people,
  picked: before,
  emails: emailsBefore,
  invalid,
}: {
  people: Pickable[];
  picked: Pickable[];
  emails: string[];
  invalid?: boolean;
}) {
  const listId = useId();
  const [picked, setPicked] = useState(before);
  const [emails, setEmails] = useState(emailsBefore);
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const [said, setSaid] = useState("");

  const root = useRef<HTMLDivElement>(null);
  // Who was picked before a reload comes back with the rest of the form (see KeepForm).
  const back = useEffectEvent((kept: Values) => {
    const ids = [kept.people ?? []].flat() as string[];
    setPicked(people.filter((p) => ids.includes(p.id)));
    const typed = String(kept.invitees ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    setEmails(typed.filter((s) => EMAIL.test(s)));
    setText(typed.filter((s) => !EMAIL.test(s)).join(" "));
  });
  useEffect(() => {
    const form = root.current?.closest("form");
    const onKept = (e: Event) => back((e as CustomEvent<Values>).detail);
    form?.addEventListener(KEPT, onKept);
    return () => form?.removeEventListener(KEPT, onKept);
  }, []);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false;
    else root.current?.dispatchEvent(new Event("input", { bubbles: true }));
    // Also for each letter: what is kept is read from the page, which React has only now changed.
  }, [picked, emails, text]);

  const q = text.trim().toLowerCase();
  const chosen = new Set(picked.map((p) => p.id));
  const matches = people
    .filter((p) => !chosen.has(p.id) && p.name.toLowerCase().includes(q))
    .slice(0, 6);
  const showing = open && matches.length > 0 && !text.includes("@");
  const current = showing ? matches[Math.min(at, matches.length - 1)] : undefined;

  function pick(p: Pickable) {
    setPicked((l) => [...l, p]);
    setText("");
    setAt(0);
    setSaid(`${p.name} added`);
  }

  /** Turns finished addresses into chips and leaves the rest in the box. */
  function take(raw: string, last: boolean) {
    const parts = raw.split(/[\s,;]+/);
    const rest = last ? "" : (parts.pop() ?? "");
    const good = parts.filter((p) => EMAIL.test(p));
    const bad = parts.filter((p) => p && !EMAIL.test(p));
    if (good.length === 0) return false;
    setEmails((l) => [...new Set([...l, ...good])]);
    setText([...bad, rest].filter(Boolean).join(" "));
    setSaid(`${good.join(", ")} added`);
    return true;
  }

  // A name still in the box, when it can only be one person: they are invited too.
  const meant = q && !text.includes("@") && matches.length === 1 ? matches[0]! : null;

  const chip =
    "inline-flex h-9 items-center gap-2 rounded-full bg-surface pr-1 pl-1.5 text-[0.9375rem]";
  const x = (label: string, onClick: () => void) => (
    <button
      type="button"
      aria-label={`Remove ${label}`}
      onClick={onClick}
      className="grid size-7 place-items-center rounded-full text-lg leading-none text-text-2 hover:bg-border-subtle"
    >
      &times;
    </button>
  );

  return (
    <div ref={root} className="space-y-1.5" data-keep-lists="people invitees">
      <label htmlFor="invitees" className="block text-[0.9375rem] font-medium">
        Invite people
      </label>
      {/* Anything still in the box is sent too, so an unfinished address is checked, not lost. */}
      <input type="hidden" name="invitees" value={[...emails, meant ? "" : text].join(",")} />
      {[...picked, ...(meant ? [meant] : [])].map((p) => (
        <input key={p.id} type="hidden" name="people" value={p.id} />
      ))}
      {picked.length + emails.length > 0 ? (
        <ul aria-label="Invited" className="flex flex-wrap gap-2 pb-1">
          {picked.map((p) => (
            <li key={p.id} className={chip}>
              <Avatar id={p.id} name={p.name} size={26} />
              {p.name}
              {x(p.name, () => setPicked((l) => l.filter((o) => o.id !== p.id)))}
            </li>
          ))}
          {emails.map((e) => (
            <li key={e} className={`${chip} pl-3.5`}>
              <span className="max-w-full wrap-anywhere">{e}</span>
              {x(e, () => setEmails((l) => l.filter((o) => o !== e)))}
            </li>
          ))}
        </ul>
      ) : null}
      <div className="relative">
        <input
          id="invitees"
          type="text"
          role="combobox"
          aria-expanded={showing}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={current ? `${listId}-${current.id}` : undefined}
          aria-invalid={invalid}
          autoComplete="off"
          autoCapitalize="none"
          value={text}
          placeholder={people.length > 0 ? "Name or email address" : "Email address"}
          onFocus={() => setOpen(true)}
          // An address still in the box stays there: turning it into a chip here would move the
          // Save button away from under the pointer.
          onBlur={() => setOpen(false)}
          onChange={(e) => {
            setOpen(true);
            setAt(0);
            if (!/[\s,;]$/.test(e.target.value) || !take(e.target.value, false)) {
              setText(e.target.value);
            }
          }}
          onKeyDown={(e) => {
            if (showing && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
              e.preventDefault();
              const step = e.key === "ArrowDown" ? 1 : matches.length - 1;
              setAt((i) => (Math.min(i, matches.length - 1) + step) % matches.length);
            } else if (e.key === "Enter") {
              // Enter adds; the button at the end saves.
              e.preventDefault();
              if (current && q) pick(current);
              else take(text, true);
            } else if (e.key === "Escape") setOpen(false);
            else if (e.key === "Backspace" && text === "") {
              if (emails.length > 0) setEmails((l) => l.slice(0, -1));
              else setPicked((l) => l.slice(0, -1));
            }
          }}
          className="h-12 w-full scroll-mb-80 rounded-lg border border-border-strong bg-raised px-3.5 text-base outline-none focus:border-accent focus:ring-3 focus:ring-accent/20 aria-invalid:border-danger"
        />
        <ul
          id={listId}
          role="listbox"
          aria-label="People you know"
          hidden={!showing}
          className="absolute inset-x-0 top-full z-20 mt-1 rounded-lg border border-border bg-raised p-1 shadow-lg"
        >
          {matches.map((p) => (
            <li
              key={p.id}
              id={`${listId}-${p.id}`}
              role="option"
              aria-selected={p.id === current?.id}
              // Keeps the focus in the box, so several people can be added in a row.
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => pick(p)}
              className="flex min-h-12 cursor-pointer items-center gap-3 rounded-md px-2.5 font-medium hover:bg-surface aria-selected:bg-surface"
            >
              <Avatar id={p.id} name={p.name} size={32} />
              {p.name}
            </li>
          ))}
        </ul>
      </div>
      <p className="text-sm text-muted">
        {meant && !showing
          ? `${meant.name} will be invited.`
          : "New people get an email with a calendar invite."}
      </p>
      <p role="status" className="sr-only">
        {said}
      </p>
    </div>
  );
}
