import { Room, Track, type Participant } from "livekit-client";

/**
 * Keeps the voices of a lesson for its replay (D-096), in the browser of the person who keeps it.
 * Each voice is recorded on its own: theirs, and those of people who said yes. Who that is comes
 * from our server (the `keep` attribute, which nobody can set for themselves or for others); the
 * sound of everyone else is never touched. It outlives one media room, because the teacher can
 * visit a breakout room, where nothing is kept.
 */

const MIME = "audio/webm;codecs=opus";
const PIECE_MS = 5000;
const BEAT_MS = 20_000;
/** The server stops at three hours as well. */
const LONGEST_MS = 3 * 60 * 60_000 - 10_000;

export function lessonSupported(): boolean {
  return (
    typeof MediaRecorder !== "undefined" &&
    typeof AudioContext !== "undefined" &&
    MediaRecorder.isTypeSupported(MIME)
  );
}

export type Mine = { id: string; voiceId: string; sinceMs: number; paused?: boolean };
type Piece = { voice: string; run: number; seq: number; data: Blob };
type Take = {
  recorder: MediaRecorder;
  into: MediaStreamAudioDestinationNode;
  from: MediaStreamAudioSourceNode | null;
  track: MediaStreamTrack | null;
  ended: Promise<void>;
};

export class LessonKeeper {
  readonly id: string;
  private readonly voiceId: string;
  private began: number;
  private paused: boolean;
  private readonly context = new AudioContext();
  private readonly takes = new Map<string, Take>();
  private readonly timers: ReturnType<typeof setInterval>[];
  private room: Room | null = null;
  private pieces: Piece[] = [];
  private sending: Promise<void> | null = null;
  /** Voices the server does not take any more: taken back, or too long. */
  private readonly over = new Set<string>();
  private finished: Promise<void> | null = null;

  constructor(
    mine: Mine,
    /** The lesson is not being kept any more, whoever ended it. */
    private readonly onEnd: () => void,
  ) {
    this.id = mine.id;
    this.voiceId = mine.voiceId;
    this.began = performance.now() - mine.sinceMs;
    this.paused = mine.paused ?? false;
    // Devices, tracks and permissions change in many ways; looking again finds all of them.
    this.timers = [
      setInterval(() => this.look(), 1000),
      setInterval(() => void this.beat(), BEAT_MS),
    ];
  }

  get voices(): number {
    return this.takes.size;
  }

  /** In the main room. */
  attach(room: Room) {
    this.room = room;
    void this.context.resume();
    this.look();
  }

  /** In a breakout room, or without connection: nothing is kept until they are back. */
  detach() {
    this.room = null;
    this.look();
  }

  /** Nothing is kept from this moment on. */
  pause() {
    this.paused = true;
    this.look();
  }
  /** Goes on. `sinceMs` says how far the lesson is, because its clock stood still. */
  resume(sinceMs: number) {
    if (!this.paused) return;
    this.began = performance.now() - sinceMs;
    this.paused = false;
    this.look();
  }

  private look() {
    if (this.finished) return;
    if (!this.paused && performance.now() - this.began > LONGEST_MS) return this.onEnd();
    const wanted = new Map<string, MediaStreamTrack | null>();
    const mic = (p: Participant) => {
      const pub = p.getTrackPublication(Track.Source.Microphone);
      return (!pub?.isMuted && pub?.track?.mediaStreamTrack) || null;
    };
    if (this.room && !this.paused) {
      wanted.set(this.voiceId, mic(this.room.localParticipant));
      for (const p of this.room.remoteParticipants.values()) {
        const voice = p.attributes.keep;
        if (voice) wanted.set(voice, mic(p));
      }
    }
    for (const [voice, take] of this.takes) {
      if (wanted.has(voice) && !this.over.has(voice)) continue;
      this.takes.delete(voice);
      this.end(take);
    }
    for (const [voice, track] of wanted) {
      if (this.over.has(voice)) continue;
      const take = this.takes.get(voice) ?? this.begin(voice);
      if (take.track === track) continue;
      take.from?.disconnect();
      take.track = track;
      take.from = track && this.context.createMediaStreamSource(new MediaStream([track]));
      take.from?.connect(take.into);
    }
  }

  private begin(voice: string): Take {
    const into = new MediaStreamAudioDestinationNode(this.context, {
      channelCount: 1,
      channelCountMode: "explicit",
    });
    const recorder = new MediaRecorder(into.stream, { mimeType: MIME, audioBitsPerSecond: 24_000 });
    let run = Math.max(0, Math.round(performance.now() - this.began));
    let seq = 0;
    recorder.onstart = () => {
      if (seq === 0) run = Math.max(0, Math.round(performance.now() - this.began));
    };
    recorder.ondataavailable = (e) => {
      if (e.data.size === 0) return;
      this.pieces.push({ voice, run, seq: seq++, data: e.data });
      this.send();
    };
    const ended = new Promise<void>((resolve) => {
      recorder.onstop = () => resolve();
    });
    recorder.start(PIECE_MS);
    const take = { recorder, into, from: null, track: null, ended };
    this.takes.set(voice, take);
    return take;
  }

  private end(take: Take) {
    take.from?.disconnect();
    if (take.recorder.state !== "inactive") take.recorder.stop();
  }

  /** One after the other, in order, and again until there is an answer. */
  private send() {
    this.sending ??= (async () => {
      let wait = 1000;
      while (this.pieces[0]) {
        const piece = this.pieces[0];
        if (this.over.has(piece.voice)) {
          this.pieces.shift();
          continue;
        }
        const { voice, run, seq } = piece;
        const res = await fetch(
          `/api/replays/${this.id}/sound?voice=${voice}&run=${run}&seq=${seq}`,
          { method: "POST", body: piece.data, headers: { "Content-Type": "audio/webm" } },
        ).catch(() => null);
        if (res && res.status < 500 && res.status !== 429) {
          this.pieces.shift();
          if (!res.ok) this.over.add(voice);
          wait = 1000;
          continue;
        }
        await new Promise((r) => setTimeout(r, wait));
        wait = Math.min(15_000, wait * 2);
      }
    })().finally(() => {
      this.sending = null;
    });
  }

  private async beat() {
    const res = await fetch(`/api/replays/${this.id}/sound`, { method: "POST" }).catch(() => null);
    if (!res?.ok || this.finished) return;
    const { live } = (await res.json()) as { live: boolean };
    if (!live) this.onEnd();
  }

  /** Stops every recorder and sends what is left. After this the lesson can be put together. */
  finish(): Promise<void> {
    this.finished ??= (async () => {
      this.timers.forEach(clearInterval);
      const takes = [...this.takes.values()];
      this.takes.clear();
      takes.forEach((t) => this.end(t));
      await Promise.all(takes.map((t) => t.ended));
      // The server waits two minutes for the last piece; so does this.
      const patience = new Promise<void>((r) => setTimeout(r, 90_000));
      if (this.sending) await Promise.race([this.sending, patience]);
      void this.context.close();
      await fetch(`/api/replays/${this.id}/done`, { method: "POST", keepalive: true }).catch(
        () => undefined,
      );
    })();
    return this.finished;
  }
}
