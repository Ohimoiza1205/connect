export type SaveState = "idle" | "waiting" | "saving" | "saved" | "failed" | "refused";

type Send = (body: string) => Promise<"saved" | "failed" | "refused">;

/**
 * Saves the newest of a stream of values, one request at a time, a moment after the last
 * change. A save that fails is tried again with the newest value; one the server refuses is not.
 */
export class Autosaver {
  private next: string | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private running: Promise<void> | null = null;

  constructor(
    private readonly sendBody: Send,
    private readonly tell: (s: SaveState) => void,
    private readonly pause = 900,
    private readonly retry = 5000,
  ) {}

  change(value: unknown) {
    this.next = JSON.stringify(value);
    this.tell("waiting");
    this.later(this.pause);
  }

  /** Saves now, for someone who is leaving the page. */
  now() {
    clearTimeout(this.timer);
    if (this.next === null || this.running) return;
    const body = this.next;
    this.next = null;
    this.tell("saving");
    this.running = this.sendBody(body).then((result) => {
      this.running = null;
      if (this.next !== null) {
        // More was typed meanwhile: that is what counts.
        this.now();
        return;
      }
      this.tell(result);
      if (result === "failed") {
        this.next = body;
        this.later(this.retry);
      }
    });
  }

  /** Saves now and waits until it is done, for something that has to come after it. */
  async flush() {
    this.now();
    while (this.running) await this.running;
  }

  /**
   * For a button that sends the same words itself: drops what is waiting and lets a save on its
   * way finish, so nothing older can arrive after the button's own request.
   */
  async settle() {
    clearTimeout(this.timer);
    this.next = null;
    await this.running;
    clearTimeout(this.timer);
    this.next = null;
    this.tell("idle");
  }

  private later(ms: number) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.now(), ms);
  }
}

export function saveText(state: SaveState): string {
  if (state === "waiting" || state === "saving") return "Saving";
  if (state === "saved") return "Saved";
  if (state === "failed") return "Not saved yet. Trying again.";
  return "";
}
