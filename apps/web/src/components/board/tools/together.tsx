"use client";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { ExcalidrawImperativeAPI, SocketId } from "@excalidraw/excalidraw/types";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { ToolIcon } from "./icons";
import {
  countVotes,
  MAX_IDEA,
  MAX_IDEAS_EACH,
  newId,
  type Ideas,
  type Live,
  type Vote,
} from "./live";
import { add, boundsOf, freePlace, inSight, madeOf, make, remove } from "./scene";
import { NOTE_COLORS, note, words } from "./templates";
import { useDrawn, useLiveState, usePeople } from "./use-live";

type Props = { api: ExcalidrawImperativeAPI; live: Live; lead: boolean };

/** What one person has done in this round, kept through a reload of the page. */
function useMine<T>(id: string | undefined, empty: T): [T, (v: T) => void] {
  const key = `connect:board:${id}`;
  const read = (): T => {
    try {
      return id ? (JSON.parse(sessionStorage.getItem(key) ?? "null") ?? empty) : empty;
    } catch {
      return empty;
    }
  };
  const [kept, setKept] = useState(() => ({ id, value: read() }));
  if (kept.id !== id) setKept({ id, value: read() });
  return [
    kept.value,
    (value) => {
      setKept({ id, value });
      try {
        sessionStorage.setItem(key, JSON.stringify(value));
      } catch {
        // Kept on the page only.
      }
    },
  ];
}

const pill =
  "pointer-events-auto flex min-h-11 items-center gap-2 rounded-lg border border-border bg-raised px-3 text-sm font-medium text-text shadow-sm";
const pillButton = "-mr-1.5 min-h-9 rounded-md px-2.5 font-medium text-accent hover:bg-surface";

/** What is going on right now, for everybody: the time that is left, a vote, a round of ideas. */
export function LiveBar({ api, live, lead }: Props) {
  const { timer, vote, ideas, lead: leader } = useLiveState(live);
  const people = usePeople(live);
  const following = useDrawn(api, () => api.getAppState().userToFollow?.socketId ?? null);
  const leads = leader && people.some((p) => p.client === leader.client) ? leader : null;
  return (
    <div className="pointer-events-none absolute top-20 left-1/2 z-10 flex w-max max-w-[calc(100%-1.5rem)] -translate-x-1/2 flex-wrap justify-center gap-2 @max-[46rem]:top-[8.75rem]">
      {timer ? <TimerPill key={timer.id} live={live} lead={lead} endsAt={timer.endsAt} /> : null}
      {vote ? <VotePill key={vote.id} api={api} live={live} lead={lead} vote={vote} /> : null}
      {ideas ? <IdeasPill key={ideas.id} api={api} live={live} lead={lead} ideas={ideas} /> : null}
      {leads && leads.client !== live.me && following !== String(leads.client) ? (
        <div className={pill}>
          {leads.name} is showing something
          <button type="button" className={pillButton} onClick={() => follow(api, leads)}>
            Follow
          </button>
        </div>
      ) : null}
      {leads?.client === live.me ? (
        <div className={pill}>
          <ToolIcon name="follow" size={18} />
          Everyone sees what you see
          <button type="button" className={pillButton} onClick={() => live.set("lead", null)}>
            Stop
          </button>
        </div>
      ) : null}
    </div>
  );
}

export const follow = (
  api: ExcalidrawImperativeAPI,
  who: { client: number; name: string } | null,
) =>
  api.updateScene({
    appState: {
      userToFollow: who ? { socketId: String(who.client) as SocketId, username: who.name } : null,
    },
  });

/** Two soft notes. A browser that was not touched yet stays silent, which is fine. */
function chime() {
  try {
    const ctx = new AudioContext();
    [660, 880].forEach((hz, i) => {
      const [tone, loud] = [ctx.createOscillator(), ctx.createGain()];
      const at = ctx.currentTime + i * 0.28;
      tone.frequency.value = hz;
      loud.gain.setValueAtTime(0, at);
      loud.gain.linearRampToValueAtTime(0.18, at + 0.03);
      loud.gain.exponentialRampToValueAtTime(0.001, at + 0.9);
      tone.connect(loud).connect(ctx.destination);
      tone.start(at);
      tone.stop(at + 1);
    });
    setTimeout(() => void ctx.close(), 2000);
  } catch {
    // No sound here.
  }
}

/** After the end it says so for a while, and then it is gone. */
const SHOWN_AFTER = 60_000;

function TimerPill({ live, lead, endsAt }: { live: Live; lead: boolean; endsAt: number }) {
  const [left, setLeft] = useState(() => endsAt - live.now());
  const rang = useRef(left <= 0);
  useEffect(() => {
    const tick = () => {
      const now = endsAt - live.now();
      setLeft(now);
      if (now > 0) rang.current = false;
      if (now <= 0 && !rang.current) {
        rang.current = true;
        chime();
      }
    };
    tick();
    const t = setInterval(tick, 250);
    return () => clearInterval(t);
  }, [live, endsAt]);
  if (left < -SHOWN_AFTER) return null;
  const s = Math.max(0, Math.ceil(left / 1000));
  const over = left <= 0;
  const clock = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  return (
    <div className={cn(pill, over && "border-danger bg-danger-subtle")} data-timer>
      <ToolIcon name="timer" size={18} />
      <span role="timer" className="tabular-nums">
        {over ? "Time is up" : clock}
      </span>
      {/* Said out loud twice, not every second. */}
      <span role="status" className="sr-only">
        {over ? "Time is up" : s <= 60 ? "One minute left" : ""}
      </span>
      {lead ? (
        <>
          <button
            type="button"
            className={pillButton}
            onClick={() =>
              live.set("timer", {
                id: live.state().timer?.id ?? newId(),
                endsAt: Math.max(endsAt, live.now()) + 60_000,
              })
            }
          >
            +1 min
          </button>
          <button type="button" className={pillButton} onClick={() => live.set("timer", null)}>
            {over ? "Close" : "Stop"}
          </button>
        </>
      ) : null}
    </div>
  );
}

const given = (on: Record<string, number>) => Object.values(on).reduce((a, b) => a + b, 0);

function VotePill({ api, live, lead, vote }: Props & { vote: Vote }) {
  // Nobody has to look for the notes that the vote is about.
  const open = vote.tally === null;
  useEffect(() => {
    if (!open) return;
    const notes = api.getSceneElements().filter((e) => madeOf(e)?.kind === "note");
    if (notes.length === 0) return;
    // With room for the buttons on their corners.
    const { x, y, width, height } = boundsOf(notes);
    const room = 28 / api.getAppState().zoom.value;
    const all = { x, y: y - room, width: width + room, height: height + room };
    if (!inSight(api, all))
      api.scrollToContent(notes, { fitToViewport: true, viewportZoomFactor: 0.8, maxZoom: 1 });
  }, [api, open]);
  const people = usePeople(live);
  const mine = people.find((p) => p.me)?.ballot;
  const left = vote.per - given(mine?.vote === vote.id ? mine.on : {});
  const voted = people.filter((p) => p.ballot?.vote === vote.id && given(p.ballot.on) > 0).length;
  if (vote.tally)
    return (
      <div className={pill}>
        <ToolIcon name="vote" size={18} />
        {Object.keys(vote.tally).length > 0 ? "Result of the vote" : "Nobody voted"}
        {lead ? (
          <button type="button" className={pillButton} onClick={() => live.set("vote", null)}>
            Close
          </button>
        ) : null}
      </div>
    );
  return (
    <div className={pill}>
      <ToolIcon name="vote" size={18} />
      <span role="status">
        {left === 0 ? "You have voted" : `You have ${left} ${left === 1 ? "vote" : "votes"}`}
      </span>
      {lead ? (
        <>
          <span className="text-text-2">
            {voted} of {people.length} voted
          </span>
          <button
            type="button"
            className={pillButton}
            onClick={() => live.set("vote", { ...vote, tally: countVotes(live.people(), vote) })}
          >
            Show result
          </button>
        </>
      ) : null}
    </div>
  );
}

/** What stands on a note, for the button that is on it. */
function textOn(all: readonly ExcalidrawElement[], id: string): string {
  const label = all.find((e) => e.type === "text" && e.containerId === id);
  return label?.type === "text" ? label.originalText.slice(0, 80) : "";
}

/** Buttons that sit on things: votes on notes, and "Show" on what is covered. */
export function OnBoard({ api, live, readOnly }: Props & { readOnly: boolean }) {
  const { vote } = useLiveState(live);
  const spots = useDrawn(api, () => {
    const v = api.getAppState();
    const all = api.getSceneElements();
    return all.flatMap((e) => {
      const kind = madeOf(e)?.kind;
      if (kind !== "note" && kind !== "cover") return [];
      const zoom = v.zoom.value;
      const at = {
        x: Math.round((e.x + v.scrollX) * zoom),
        y: Math.round((e.y + v.scrollY) * zoom),
        w: Math.round(e.width * zoom),
        h: Math.round(e.height * zoom),
      };
      if (at.x > v.width || at.y > v.height || at.x + at.w < 0 || at.y + at.h < 0) return [];
      return [{ id: e.id, kind, ...at, text: kind === "note" ? textOn(all, e.id) : "" }];
    });
  });
  const [on, setOn] = useMine<Record<string, number>>(vote?.id, {});
  // Also after a reload: the others learn about it again.
  const announce = useEffectEvent(() =>
    live.mine("ballot", vote && !vote.tally ? { vote: vote.id, on } : null),
  );
  useEffect(() => announce(), [vote?.id, vote?.tally, on]);

  const left = vote ? vote.per - given(on) : 0;
  const best = vote?.tally ? Math.max(0, ...Object.values(vote.tally)) : 0;
  return (
    <div className="pointer-events-none absolute inset-0 z-[3] overflow-hidden">
      {spots.map((s) => {
        if (s.kind === "cover")
          return readOnly ? null : (
            <button
              key={s.id}
              type="button"
              style={{ left: s.x + s.w / 2, top: s.y + s.h / 2 }}
              onClick={() => remove(api, s.id)}
              className="pointer-events-auto absolute min-h-11 -translate-1/2 rounded-md bg-white px-4 font-medium text-[#14171c] shadow-sm hover:bg-[#eef3fd]"
            >
              Show
            </button>
          );
        if (!vote) return null;
        const place = { left: s.x + s.w, top: s.y };
        if (vote.tally) {
          const n = vote.tally[s.id] ?? 0;
          return n > 0 ? (
            <span
              key={s.id}
              style={place}
              className={cn(
                "absolute grid h-9 min-w-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white px-2 text-base font-semibold tabular-nums shadow-sm",
                n === best ? "bg-accent text-on-accent" : "bg-[#14171c] text-white",
              )}
            >
              {n}
              <span className="sr-only">
                {n === 1 ? " vote" : " votes"} for {s.text || "an empty note"}
              </span>
            </span>
          ) : null;
        }
        const n = on[s.id] ?? 0;
        const name = s.text || "an empty note";
        return (
          <span
            key={s.id}
            style={place}
            className="absolute flex -translate-x-1/2 -translate-y-1/2"
          >
            {n > 0 ? (
              <button
                type="button"
                aria-label={`Take back a vote for ${name}`}
                onClick={() => {
                  const { [s.id]: was = 0, ...rest } = on;
                  setOn(was > 1 ? { ...rest, [s.id]: was - 1 } : rest);
                }}
                className="pointer-events-auto grid size-11 place-items-center rounded-l-full border-2 border-r-0 border-white bg-raised text-xl text-text shadow-sm hover:bg-surface"
              >
                −
              </button>
            ) : null}
            <button
              type="button"
              aria-label={`Vote for ${name}${n > 0 ? `, ${n} given` : ""}`}
              aria-disabled={left === 0}
              onClick={() => (left > 0 ? setOn({ ...on, [s.id]: n + 1 }) : undefined)}
              className={cn(
                "pointer-events-auto grid h-11 min-w-11 place-items-center border-2 border-white text-lg font-semibold tabular-nums shadow-sm",
                n > 0
                  ? "rounded-r-full bg-accent text-on-accent"
                  : "rounded-full bg-raised text-text",
                left === 0 ? "cursor-default" : "hover:brightness-95",
                left === 0 && n === 0 && "opacity-50",
              )}
            >
              {n > 0 ? n : "+"}
            </button>
          </span>
        );
      })}
    </div>
  );
}

/** How long to wait for the ideas of people with a slow connection. */
const COLLECT_MS = 1500;

function IdeasPill({ api, live, lead, ideas }: Props & { ideas: Ideas }) {
  const people = usePeople(live);
  const [mine, setMine] = useMine<string[]>(ideas.id, []);
  const [draft, setDraft] = useState("");
  const [open, setOpen] = useState(true);
  const field = useRef<HTMLInputElement>(null);
  const collecting = ideas.state === "collect";

  // The others see how many there are. What they say leaves this browser when it is time.
  useEffect(() => {
    live.mine("ideas", { round: ideas.id, count: mine.length, given: collecting ? mine : [] });
  }, [live, ideas.id, mine, collecting]);
  useEffect(() => () => live.mine("ideas", null), [live]);

  /** One person puts all of them on the board, so that they lie in order and none is there twice. */
  const collect = useEffectEvent(() => {
    const notes = live
      .people()
      .flatMap((p) =>
        p.ideas?.round === ideas.id ? p.ideas.given.map((t) => ({ text: t, name: p.name })) : [],
      );
    live.set("ideas", null);
    if (notes.length === 0) return;
    const colors = Object.values(NOTE_COLORS);
    const names = [...new Set(notes.map((n) => n.name))];
    // In no order when nobody is to know whose they are.
    const order = ideas.names ? notes : notes.toSorted((a, b) => hash(a.text) - hash(b.text));
    const across = Math.max(3, Math.min(8, Math.ceil(Math.sqrt(order.length * 1.6))));
    const down = Math.ceil(order.length / across);
    const top = ideas.question ? 64 : 0;
    const at = freePlace(api, { width: across * 224, height: down * 224 + top });
    // Below what is there when there is no room.
    const drawn = api.getSceneElements();
    const taken = drawn.length > 0 ? boundsOf(drawn) : null;
    const y = taken && at.y < taken.y + taken.height ? taken.y + taken.height + 60 : at.y;
    const made = make([
      ...(ideas.question ? [words(at.x, y, ideas.question, 32)] : []),
      ...order.map((n, i) =>
        note(
          at.x + (i % across) * 224,
          y + top + Math.floor(i / across) * 224,
          ideas.names ? colors[names.indexOf(n.name) % colors.length]! : NOTE_COLORS.Yellow,
          ideas.names ? `${n.text}\n\n${n.name}` : n.text,
        ),
      ),
    ]);
    add(api, made, { select: false });
    api.scrollToContent(made, { fitToContent: true });
  });
  const mineToDo = people.some((p) => p.client === ideas.by) ? ideas.by === live.me : lead;
  useEffect(() => {
    if (!mineToDo || !collecting) return;
    const t = setTimeout(() => collect(), COLLECT_MS);
    return () => clearTimeout(t);
  }, [mineToDo, collecting]);

  const total = people.reduce((n, p) => n + (p.ideas?.round === ideas.id ? p.ideas.count : 0), 0);
  const addIdea = () => {
    const t = draft.trim();
    if (!t || mine.length >= MAX_IDEAS_EACH) return;
    setMine([...mine, t]);
    setDraft("");
    field.current?.focus();
  };
  if (collecting)
    return (
      <div className={pill} role="status">
        Putting the ideas on the board…
      </div>
    );
  if (!open)
    return (
      <div className={pill}>
        <ToolIcon name="ideas" size={18} />
        Ideas: {total}
        <button type="button" className={pillButton} onClick={() => setOpen(true)}>
          Write
        </button>
      </div>
    );
  return (
    <section
      aria-label="Your ideas"
      className="pointer-events-auto w-[26rem] max-w-full rounded-lg border border-border bg-raised p-4 text-text shadow-md"
    >
      <div className="flex items-start gap-2">
        <h2 className="min-w-0 flex-1 text-base font-semibold wrap-anywhere">
          {ideas.question || "Write down your ideas"}
        </h2>
        <button
          type="button"
          aria-label="Make smaller"
          onClick={() => setOpen(false)}
          className="-mt-2 -mr-2 grid size-11 place-items-center rounded-md hover:bg-surface"
        >
          <ToolIcon name="close" size={18} />
        </button>
      </div>
      <p className="text-sm text-text-2">
        Nobody sees them yet.{" "}
        {ideas.names ? "Your name will be on them." : "They are shown without names."}
      </p>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          addIdea();
        }}
      >
        <input
          ref={field}
          aria-label="Your idea"
          value={draft}
          maxLength={MAX_IDEA}
          onChange={(e) => setDraft(e.target.value)}
          className="h-11 min-w-0 flex-1 rounded-md border border-border-strong bg-raised px-3 text-base"
        />
        <Button type="submit" variant="secondary" disabled={mine.length >= MAX_IDEAS_EACH}>
          Add
        </Button>
      </form>
      {mine.length > 0 ? (
        <ul className="mt-3 max-h-40 space-y-1 overflow-y-auto">
          {mine.map((t, i) => (
            <li key={i} className="flex items-center gap-2 rounded-md bg-surface pl-3">
              <span className="min-w-0 flex-1 py-1.5 wrap-anywhere">{t}</span>
              <button
                type="button"
                aria-label={`Remove ${t}`}
                onClick={() => setMine(mine.filter((_, j) => j !== i))}
                className="grid size-11 shrink-0 place-items-center rounded-md hover:bg-surface-2"
              >
                <ToolIcon name="close" size={16} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="mt-3 flex min-h-11 items-center gap-2">
        <span className="mr-auto text-sm text-text-2" role="status">
          {total} {total === 1 ? "idea" : "ideas"} so far
        </span>
        {lead ? (
          <>
            <Button variant="ghost" onClick={() => live.set("ideas", null)}>
              Cancel
            </Button>
            <Button
              disabled={total === 0}
              onClick={() => live.set("ideas", { ...ideas, state: "collect", by: live.me })}
            >
              Show all
            </Button>
          </>
        ) : null}
      </div>
    </section>
  );
}

function hash(s: string): number {
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h;
}

/** Following: everybody tells where they look, and whoever follows goes there. */
export function useFollowing(
  api: ExcalidrawImperativeAPI | null,
  live: Live | null,
  readOnly: boolean,
) {
  useEffect(() => {
    if (!api || !live) return;
    let sent = 0;
    let later: ReturnType<typeof setTimeout> | undefined;
    const send = () => {
      sent = Date.now();
      const v = api.getAppState();
      const zoom = v.zoom.value;
      live.mine("view", [-v.scrollX, -v.scrollY, v.width / zoom, v.height / zoom]);
    };
    const onScroll = () => {
      clearTimeout(later);
      const wait = 120 - (Date.now() - sent);
      if (wait <= 0) send();
      else later = setTimeout(send, wait);
    };
    // Who only watches is not followed.
    const stopScroll = readOnly ? undefined : api.onScrollChange(onScroll);
    if (!readOnly) send();

    let leader = 0;
    let at = "";
    const look = () => {
      const lead = live.state().lead;
      const people = live.people();
      const here = lead && people.some((p) => p.client === lead.client) ? lead : null;
      const followed = api.getAppState().userToFollow;
      if ((here?.client ?? 0) !== leader) {
        const before = leader;
        leader = here?.client ?? 0;
        if (here && here.client !== live.me) return follow(api, here);
        if (!here && followed?.socketId === String(before)) return follow(api, null);
      }
      if (!followed) return void (at = "");
      const them = people.find((p) => String(p.client) === followed.socketId);
      if (!them) return follow(api, null);
      if (!them.view) return;
      const key = JSON.stringify([them.client, them.view]);
      if (key === at) return;
      at = key;
      const v = api.getAppState();
      const { x, y, width, height } = them.view;
      const zoom = Math.max(0.1, Math.min(30, v.width / width, v.height / height));
      api.updateScene({
        appState: {
          zoom: { value: zoom as never },
          scrollX: v.width / 2 / zoom - (x + width / 2),
          scrollY: v.height / 2 / zoom - (y + height / 2),
        },
      });
    };
    look();
    const stops = [live.subscribe(look), api.onUserFollow(() => setTimeout(look))];
    return () => {
      clearTimeout(later);
      stopScroll?.();
      stops.forEach((s) => s());
    };
  }, [api, live, readOnly]);
}
