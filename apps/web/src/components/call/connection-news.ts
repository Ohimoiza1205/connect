/**
 * Tells Connect when this person is connected, when they leave and how good the connection was in
 * between (D-100): how often it broke and for how many seconds it was weak. Said at most once a
 * minute and only when there is something to say. Nothing in the call waits for it.
 */
const EVERY_MS = 60_000;

export class ConnectionNews {
  private began = performance.now();
  private lost = 0;
  private weakMs = 0;
  private weakSince: number | null = null;
  private joined = false;
  private done = false;
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(private readonly code: string) {}

  /** The way in begins now. */
  start() {
    this.began = performance.now();
  }

  connected() {
    if (this.joined) return;
    this.joined = true;
    this.send({ joinMs: Math.min(120_000, Math.round(performance.now() - this.began)) });
    this.timer = setInterval(() => {
      const news = this.take();
      if (news.lost > 0 || news.weakSec > 0) this.send(news);
    }, EVERY_MS);
  }

  broke() {
    this.lost++;
  }

  weak(is: boolean) {
    const now = performance.now();
    if (this.weakSince !== null) this.weakMs += now - this.weakSince;
    this.weakSince = is ? now : null;
  }

  /** Leaving, or the page is going. */
  stop() {
    clearInterval(this.timer);
    if (!this.joined || this.done) return;
    this.done = true;
    this.send({ ...this.take(), left: true });
  }

  /** What happened since the last time, which is then no longer news. */
  private take() {
    this.weak(this.weakSince !== null);
    const weakSec = Math.min(120, Math.floor(this.weakMs / 1000));
    const news = { lost: Math.min(50, this.lost), weakSec };
    this.lost = 0;
    this.weakMs = 0;
    return news;
  }

  private send(news: { joinMs?: number; lost?: number; weakSec?: number; left?: boolean }) {
    void fetch(`/api/meetings/${this.code}/connection`, {
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(news),
    }).catch(() => undefined);
  }
}
