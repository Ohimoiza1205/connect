"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { AppIcon } from "@/components/app/icons";
import type { Moment } from "@/lib/replay/moments";
import { clockText } from "@/lib/replay/playback";

export type Word = { t: number; who: string; text: string };
export type Mark = { id: string; atMs: number; note: string };

const TAB =
  "h-11 border-b-2 border-transparent px-1 font-medium text-text-2 aria-selected:border-accent aria-selected:text-text";

const TABS = { words: "Spoken", board: "Board", marks: "Marks" };
/** A shorter list is read quicker than it is searched, and a phone has no room to spare. */
const SEARCH_FROM = 8;
type Tab = keyof typeof TABS;

/** What was said and written, to read and search, and this person's own marks. Pressing one goes there. */
export function Moments({
  words,
  board,
  marks,
  time,
  onGo,
  onClose,
  onNote,
  onRemove,
}: {
  words: Word[];
  board: Moment[];
  marks: Mark[];
  time: number;
  onGo: (ms: number) => void;
  onClose: () => void;
  onNote: (id: string, note: string) => void;
  onRemove: (id: string) => void;
}) {
  const tabs = [
    ...(words.length > 0 ? (["words"] as const) : []),
    ...(board.length > 0 ? (["board"] as const) : []),
    "marks" as const,
  ];
  const [chosen, setTab] = useState<Tab | null>(null);
  const tab = chosen && tabs.includes(chosen) ? chosen : tabs[0]!;
  const [find, setFind] = useState("");
  const list = useRef<HTMLOListElement>(null);
  const lines = useMemo(
    () =>
      tab === "board"
        ? board.map((m) => ({ ...m, who: "" }))
        : words.map((w) => ({ ...w, page: false })),
    [tab, words, board],
  );
  const look = lines.length >= SEARCH_FROM ? find.trim().toLowerCase() : "";
  const found = useMemo(
    () => (look ? lines.filter((l) => l.text.toLowerCase().includes(look)) : lines),
    [lines, look],
  );
  const now = look ? -1 : found.findLastIndex((l) => l.t <= time);
  useEffect(() => {
    const el = list.current;
    const line = el?.children[now] as HTMLElement | undefined;
    // Only this list moves, and not while somebody reads elsewhere in it.
    if (!el || !line || el.matches(":hover, :focus-within")) return;
    el.scrollTop = line.offsetTop - el.offsetTop - el.clientHeight / 3;
  }, [now, tab]);
  return (
    <section
      aria-label="Moments"
      className="lesson-moments flex min-h-0 flex-col border-border-subtle bg-bg max-lg:h-2/5 max-lg:border-t lg:w-80 lg:border-l"
    >
      <div className="flex items-center gap-4 border-b border-border-subtle pr-1 pl-4">
        <div role="tablist" aria-label="Moments" className="mr-auto flex gap-4">
          {tabs.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              id={`tab-${t}`}
              aria-selected={tab === t}
              aria-controls="moments-list"
              onClick={() => setTab(t)}
              className={TAB}
            >
              {TABS[t]}
            </button>
          ))}
        </div>
        <button
          type="button"
          aria-label="Close moments"
          title="Close"
          onClick={onClose}
          className="grid size-11 place-items-center rounded-full text-text-2 hover:bg-surface"
        >
          <AppIcon name="close" />
        </button>
      </div>
      <div
        id="moments-list"
        role="tabpanel"
        aria-labelledby={`tab-${tab}`}
        className="flex min-h-0 flex-1 flex-col"
      >
        {tab !== "marks" ? (
          <>
            {lines.length >= SEARCH_FROM ? (
              <input
                type="search"
                value={find}
                data-kept
                onChange={(e) => setFind(e.target.value)}
                aria-label={tab === "words" ? "Search what was said" : "Search the board"}
                placeholder="Search"
                className="mx-4 mt-3 h-11 rounded-md border border-border-strong bg-raised px-3"
              />
            ) : null}
            {found.length === 0 ? (
              <p role="status" className="px-4 py-3 text-text-2">
                Nothing found
              </p>
            ) : (
              <ol
                ref={list}
                className="mt-2 min-h-0 flex-1 overflow-y-auto px-2 pb-2"
                tabIndex={-1}
              >
                {found.map((w, i) => (
                  <li key={`${w.t}-${i}`}>
                    <button
                      type="button"
                      aria-current={i === now ? "true" : undefined}
                      onClick={() => onGo(w.t)}
                      className={`w-full rounded-md px-2 py-1.5 text-left hover:bg-surface aria-[current]:bg-accent-subtle ${w.who ? "" : "flex min-h-11 items-center gap-3"}`}
                    >
                      <span className="block text-sm text-muted">
                        <span className="tabular-nums">{clockText(w.t)}</span> {w.who}
                      </span>
                      <span className={w.page ? "font-semibold" : undefined}>{w.text}</span>
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </>
        ) : marks.length === 0 ? (
          <p className="px-4 py-3 text-text-2">No marks yet</p>
        ) : (
          <ol className="min-h-0 flex-1 overflow-y-auto p-2">
            {marks.map((m) => (
              <li key={m.id} className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label={`Go to ${clockText(m.atMs)}`}
                  onClick={() => onGo(m.atMs)}
                  className="h-11 rounded-md px-2 font-medium text-accent tabular-nums hover:bg-surface"
                >
                  {clockText(m.atMs)}
                </button>
                <input
                  defaultValue={m.note}
                  data-kept
                  maxLength={200}
                  aria-label={`Note at ${clockText(m.atMs)}`}
                  placeholder="Add a note"
                  onBlur={(e) => {
                    const note = e.target.value.trim();
                    if (note !== m.note) onNote(m.id, note);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.currentTarget.blur();
                  }}
                  className="h-11 min-w-0 flex-1 rounded-md px-2 hover:bg-surface focus:bg-surface"
                />
                <button
                  type="button"
                  aria-label={`Remove the mark at ${clockText(m.atMs)}`}
                  title="Remove"
                  onClick={() => onRemove(m.id)}
                  className="grid size-11 shrink-0 place-items-center rounded-full text-text-2 hover:bg-surface"
                >
                  <AppIcon name="trash" />
                </button>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
