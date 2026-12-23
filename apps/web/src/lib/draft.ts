import { Autosaver, type SaveState, type SendResult } from "./autosave";

/**
 * Words someone is writing, looked after until the server has them. The server's answer carries
 * a stamp of what it holds; every save names the stamp it started from, so an old page or a
 * second window can never write over newer words without the person choosing to. Until a save
 * arrives, the words are also kept in this tab, which survives a reload and signing in again.
 */
export type DraftView<T> = {
  value: T;
  state: SaveState;
  /** Other words for the same place: the person picks which to keep. */
  other: T | null;
};

type Kept<T> = { value: T; stamp: string; at: number };
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const PREFIX = "connect.draft:";
const KEEP_MS = 7 * 86_400_000;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export class Draft<T> {
  private stamp: string | null = null;
  private view: DraftView<T>;
  private touched = false;
  /** What the server had when this page last knew. */
  private basis: T;
  private saver: Autosaver;

  constructor(
    private readonly o: {
      url: string;
      readUrl?: string;
      /** Whose words these are, so the next person on this computer never sees them. */
      owner: string;
      initial: T;
      tell: (v: DraftView<T>) => void;
      store?: () => Store | null;
      fetch?: typeof fetch;
    },
  ) {
    this.view = { value: o.initial, state: "idle", other: null };
    this.basis = o.initial;
    this.saver = new Autosaver(
      (body) => this.send(body),
      (state) => this.show({ state }),
    );
  }

  start() {
    this.saver.start();
    void this.load();
  }
  stop() {
    this.saver.stop();
  }

  set(value: T) {
    this.touched = true;
    this.show({ value });
    this.keep();
    if (!this.view.other) this.saver.change(value);
  }
  now() {
    this.saver.now();
  }
  flush() {
    return this.saver.flush();
  }
  /** Which version on the server these words started from. Null while that is not known. */
  get basedOn() {
    return this.stamp;
  }
  get value() {
    return this.view.value;
  }
  settle() {
    return this.saver.settle();
  }
  /** Nothing here still has to reach the server. */
  get safe() {
    return !this.view.other && (this.view.state === "idle" || this.view.state === "saved");
  }
  /** A button did not get through: go on looking after the words. */
  resume() {
    this.saver.change(this.view.value);
  }
  /** A button handed these words over itself. More may have been typed while it did. */
  done(handed: T) {
    this.touched = !same(handed, this.view.value);
    this.basis = handed;
    this.stamp = null;
    if (this.touched) this.saver.change(this.view.value);
    else this.forget();
    void this.load();
  }

  /** Keep what is on the screen, or take the other words. */
  choose(which: "mine" | "other") {
    const { other } = this.view;
    if (!other) return;
    this.show({ other: null, ...(which === "other" ? { value: other } : {}) });
    // The other words may be ones that never reached the server, so both choices are saved.
    this.saver.change(this.view.value);
  }

  /** What the server has now. The page may have been drawn long ago (the Back button). */
  private async load(): Promise<boolean> {
    try {
      const res = await (this.o.fetch ?? fetch)(this.o.readUrl ?? this.o.url, {
        cache: "no-store",
      });
      if (!res.ok) return false;
      const { value, stamp } = (await res.json()) as { value: T; stamp: string };
      if (this.stamp !== null) return true;
      this.stamp = stamp;
      const kept = this.kept();
      if (this.touched) {
        if (!same(value, this.basis) && !same(value, this.view.value))
          this.show({ other: value, state: "stale" });
        // Words kept from before, and more typed before they could be shown.
        else if (kept && !same(kept.value, this.view.value) && !same(kept.value, value))
          this.show({ other: kept.value, state: "stale" });
      } else if (kept && !same(kept.value, value)) {
        if (kept.stamp === stamp) {
          this.show({ value: kept.value });
          this.saver.change(kept.value);
        } else {
          this.show({ value, other: kept.value, state: "stale" });
        }
      } else {
        this.forget();
        this.show({ value });
      }
      return true;
    } catch {
      return false;
    }
  }

  private async send(body: string): Promise<SendResult> {
    if (this.stamp === null && !(await this.load())) return "failed";
    if (this.view.other) return "stale";
    try {
      const text = JSON.stringify({ ...(JSON.parse(body) as object), stamp: this.stamp });
      const res = await (this.o.fetch ?? fetch)(this.o.url, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: text,
        // Browsers finish small requests even after the page is closed.
        keepalive: text.length < 15_000,
      });
      if (res.status === 401) return "signed_out";
      if (res.status >= 500 || res.status === 429) return "failed";
      const answer = (await res.json()) as { stamp?: string; value?: T; error?: string };
      if (answer.stamp) this.stamp = answer.stamp;
      if (res.ok) {
        if (same(JSON.parse(body), this.view.value)) this.forget();
        else this.keep();
        return "saved";
      }
      if (answer.error === "stale" && answer.value !== undefined) {
        if (same(answer.value, this.view.value)) {
          this.forget();
          return "saved";
        }
        this.show({ other: answer.value });
        return "stale";
      }
      return "refused";
    } catch {
      return "failed";
    }
  }

  private show(part: Partial<DraftView<T>>) {
    this.view = { ...this.view, ...part };
    this.o.tell(this.view);
  }

  private get store(): Store | null {
    try {
      return this.o.store ? this.o.store() : window.sessionStorage;
    } catch {
      return null;
    }
  }
  private get key() {
    return `${PREFIX}${this.o.owner}:${this.o.readUrl ?? this.o.url}`;
  }
  private keep() {
    if (this.stamp === null) return;
    const kept: Kept<T> = { value: this.view.value, stamp: this.stamp, at: Date.now() };
    try {
      this.store?.setItem(this.key, JSON.stringify(kept));
    } catch {
      // Full or switched off: the server copy is the one that matters.
    }
  }
  private kept(): Kept<T> | null {
    try {
      const kept = JSON.parse(this.store?.getItem(this.key) ?? "null") as Kept<T> | null;
      return kept && Date.now() - kept.at < KEEP_MS ? kept : null;
    } catch {
      return null;
    }
  }
  private forget() {
    try {
      this.store?.removeItem(this.key);
    } catch {
      // Nothing was kept.
    }
  }
}

/** Signing out: nothing that was being written stays behind in this tab. */
export function forgetDrafts() {
  try {
    for (const key of Object.keys(sessionStorage)) {
      if (key.startsWith(PREFIX)) sessionStorage.removeItem(key);
    }
  } catch {
    // Storage is switched off.
  }
}
