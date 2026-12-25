"use client";
/**
 * What people do together on a whiteboard besides drawing: a timer, a vote, a round of ideas and
 * following somebody (D-087). What everybody must see is in the shared document, where only people
 * with a pen can write. What belongs to one person for a moment (their votes, their ideas, where
 * they look) travels with their pointer, is never saved, and also works for people who only watch.
 */
import type { Awareness } from "y-protocols/awareness";
import type * as Y from "yjs";
import type { Box } from "./scene";

export type Timer = { id: string; endsAt: number };
export type Vote = {
  id: string;
  per: number;
  /** Null while people vote. */
  tally: Record<string, number> | null;
};
export type Ideas = {
  id: string;
  question: string;
  names: boolean;
  state: "write" | "collect";
  /** Who puts them on the board. */
  by?: number;
};
export type Lead = { client: number; name: string };
export const PAPERS = ["plain", "squared", "lined", "dots", "music"] as const;
export type Paper = (typeof PAPERS)[number];

export type LiveState = {
  timer: Timer | null;
  vote: Vote | null;
  ideas: Ideas | null;
  lead: Lead | null;
  paper: Paper;
};
export type Person = {
  client: number;
  name: string;
  me: boolean;
  view: Box | null;
  /** For whoever leads here: the page they have before them, from 0. */
  page: number | null;
  ballot: { vote: string; on: Record<string, number> } | null;
  ideas: { round: string; count: number; given: string[] } | null;
};

export const MAX_IDEAS_EACH = 20;
export const MAX_IDEA = 140;
const EMPTY: LiveState = { timer: null, vote: null, ideas: null, lead: null, paper: "plain" };

type Loose = Record<string, unknown>;
const thing = (v: unknown): Loose | null =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Loose) : null;
const text = (v: unknown, most: number) => (typeof v === "string" ? v.slice(0, most) : "");
const whole = (v: unknown, most: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(most, Math.floor(v))) : 0;

/** What came from other people's browsers is read with care: it may be anything. */
export function readLive(
  live: { get(k: string): unknown },
  look: { get(k: string): unknown },
): LiveState {
  const timer = thing(live.get("timer"));
  const vote = thing(live.get("vote"));
  const ideas = thing(live.get("ideas"));
  const lead = thing(live.get("lead"));
  const tally = thing(vote?.tally);
  return {
    timer:
      timer && typeof timer.endsAt === "number" && Number.isFinite(timer.endsAt)
        ? { id: text(timer.id, 60), endsAt: timer.endsAt }
        : null,
    vote: vote
      ? {
          id: text(vote.id, 60),
          per: Math.max(1, whole(vote.per, 10)),
          tally: tally
            ? Object.fromEntries(
                Object.entries(tally)
                  .slice(0, 2000)
                  .map(([k, n]) => [k, whole(n, 100_000)]),
              )
            : null,
        }
      : null,
    ideas: ideas
      ? {
          id: text(ideas.id, 60),
          question: text(ideas.question, 200),
          names: ideas.names === true,
          state: ideas.state === "collect" ? "collect" : "write",
          by: whole(ideas.by, 2 ** 53),
        }
      : null,
    lead: lead ? { client: whole(lead.client, 2 ** 53), name: text(lead.name, 80) } : null,
    paper: PAPERS.find((p) => p === look.get("paper")) ?? "plain",
  };
}

function readPerson(client: number, state: Loose, me: boolean): Person {
  const view = Array.isArray(state.view) ? (state.view as unknown[]) : null;
  const ballot = thing(state.ballot);
  const ideas = thing(state.ideas);
  const box = view?.length === 4 && view.every((n) => typeof n === "number" && Number.isFinite(n));
  const [x, y, width, height] = (box ? view : []) as number[];
  return {
    client,
    name: text(thing(state.user)?.name, 80) || "Someone",
    me,
    view: width! > 0 && height! > 0 ? { x: x!, y: y!, width: width!, height: height! } : null,
    page: typeof state.page === "number" ? whole(state.page, 10_000) : null,
    ballot: ballot
      ? {
          vote: text(ballot.vote, 60),
          on: Object.fromEntries(
            Object.entries(thing(ballot.on) ?? {})
              .slice(0, 10)
              .map(([k, n]) => [k, whole(n, 10)]),
          ),
        }
      : null,
    ideas: ideas
      ? {
          round: text(ideas.round, 60),
          count: whole(ideas.count, MAX_IDEAS_EACH),
          given: (Array.isArray(ideas.given) ? ideas.given : [])
            .slice(0, MAX_IDEAS_EACH)
            .map((t) => text(t, MAX_IDEA).trim())
            .filter(Boolean),
        }
      : null,
  };
}

/** Adds up a vote. Nobody has more votes than was agreed, whatever their browser says. */
export function countVotes(people: readonly Person[], vote: Vote): Record<string, number> {
  const tally: Record<string, number> = {};
  for (const p of people) {
    if (p.ballot?.vote !== vote.id) continue;
    let left = vote.per;
    for (const [id, n] of Object.entries(p.ballot.on)) {
      const given = Math.min(n, left);
      left -= given;
      if (given > 0) tally[id] = (tally[id] ?? 0) + given;
    }
  }
  return tally;
}

export class Live {
  private readonly live: Y.Map<unknown>;
  private readonly look: Y.Map<unknown>;
  private readonly listeners = new Set<() => void>();
  private current: LiveState = EMPTY;
  private everybody: Person[] = [];
  private stop: () => void;

  constructor(
    private readonly doc: Y.Doc,
    readonly awareness: Awareness,
    /** How far the server's clock is ahead of this one. */
    private readonly ahead: number,
  ) {
    this.live = doc.getMap("live");
    this.look = doc.getMap("look");
    const onLive = () => {
      this.current = readLive(this.live, this.look);
      this.tell();
    };
    const onPeople = () => {
      this.everybody = [...awareness.getStates()].map(([id, s]) =>
        readPerson(id, s, id === awareness.clientID),
      );
      this.tell();
    };
    this.live.observe(onLive);
    this.look.observe(onLive);
    awareness.on("change", onPeople);
    this.stop = () => {
      this.live.unobserve(onLive);
      this.look.unobserve(onLive);
      awareness.off("change", onPeople);
    };
    onLive();
    onPeople();
  }

  private tell() {
    for (const l of this.listeners) l();
  }
  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => void this.listeners.delete(l);
  };
  state = () => this.current;
  people = () => this.everybody;
  now = () => Date.now() + this.ahead;
  get me() {
    return this.awareness.clientID;
  }

  set<K extends "timer" | "vote" | "ideas" | "lead">(key: K, value: LiveState[K]) {
    if (value) this.live.set(key, value);
    else this.live.delete(key);
  }
  setPaper(paper: Paper) {
    this.look.set("paper", paper);
  }
  /** Something of one's own, for as long as this page is open. */
  mine(key: "view" | "page" | "ballot" | "ideas", value: unknown) {
    this.awareness.setLocalStateField(key, value);
  }
  destroy() {
    this.stop();
    this.listeners.clear();
  }
}

export const newId = () => crypto.randomUUID();
