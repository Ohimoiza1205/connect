import { Room, Track, type LocalTrackPublication } from "livekit-client";
import { encodeCallMessage } from "./layout";

/*
 * The pretend student of a practice call (D-095). It takes part like anyone else: it waits in the
 * lobby, sends a picture and sound through the media server, and raises its hand. So what the
 * teacher sees and hears is the real thing, and not a drawing of it. It runs in their own browser.
 */

const CLIP = "/media/people/8136089";
const WIDTH = 640;
const HEIGHT = 360;

export type Student = {
  /** Asks to come in. Settles when it is in the call, or when it will not be. */
  join: () => Promise<boolean>;
  raiseHand: () => void;
  /** Says a piece of sound to the call, as this student. */
  say: (sound: AudioBuffer, ctx: AudioContext) => Promise<void>;
  stop: () => void;
};

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** A short film of a young person at a laptop, as a camera would send it. */
async function film(): Promise<{ track: MediaStreamTrack; stop: () => void } | null> {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const g = canvas.getContext("2d");
  const track = canvas.captureStream?.(12).getVideoTracks()[0];
  if (!g || !track) return null;
  const video = document.createElement("video");
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.src = `${CLIP}.mp4`;
  // Shown until the film runs, and instead of it where films may not play.
  const still = new Image();
  still.src = `${CLIP}.jpg`;
  await still.decode().catch(() => undefined);
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
    void video.play().catch(() => undefined);
  const draw = () => {
    const moving = video.readyState >= 2;
    const w = moving ? video.videoWidth : still.naturalWidth;
    const h = moving ? video.videoHeight : still.naturalHeight;
    if (!w || !h) return;
    const by = Math.max(WIDTH / w, HEIGHT / h);
    g.drawImage(
      moving ? video : still,
      (WIDTH - w * by) / 2,
      (HEIGHT - h * by) / 2,
      w * by,
      h * by,
    );
  };
  draw();
  const beat = setInterval(draw, 80);
  return {
    track,
    stop: () => {
      clearInterval(beat);
      track.stop();
      video.pause();
      video.removeAttribute("src");
    },
  };
}

export function practiceStudent(code: string): Student {
  const room = new Room({ dynacast: true });
  let over = false;
  let picture: Awaited<ReturnType<typeof film>> = null;

  const ask = (what: "knock" | "enter") =>
    fetch(`/api/meetings/${code}/practice`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ do: what }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null) as Promise<{ state?: string; url?: string; token?: string } | null>;

  return {
    async join() {
      await wait(1200);
      if (over || (await ask("knock"))?.state !== "waiting") return false;
      while (!over) {
        await wait(1200);
        if (over) return false;
        const pass = await ask("enter");
        if (over || pass?.state === "gone") return false;
        if (pass?.state !== "admitted" || !pass.url || !pass.token) continue;
        await room.connect(pass.url, pass.token, { autoSubscribe: false });
        picture = await film();
        if (over) {
          picture?.stop();
          return false;
        }
        if (picture) {
          await room.localParticipant.publishTrack(picture.track, {
            source: Track.Source.Camera,
            simulcast: false,
          });
        }
        return true;
      }
      return false;
    },
    raiseHand() {
      void room.localParticipant
        .publishData(encodeCallMessage({ t: "hand", up: true }), { reliable: true })
        .catch(() => undefined);
    },
    async say(sound, ctx) {
      const out = ctx.createMediaStreamDestination();
      const source = ctx.createBufferSource();
      source.buffer = sound;
      source.connect(out);
      let sent: LocalTrackPublication | undefined;
      try {
        sent = await room.localParticipant.publishTrack(out.stream.getAudioTracks()[0]!, {
          source: Track.Source.Microphone,
          dtx: false,
        });
        // The others need a moment to pick up a new track, or the first word is lost.
        await wait(900);
        const done = new Promise((end) => (source.onended = end));
        source.start();
        await Promise.race([done, wait(sound.duration * 1000 + 1500)]);
        await wait(400);
      } finally {
        if (sent?.track) await room.localParticipant.unpublishTrack(sent.track).catch(() => null);
      }
    },
    stop() {
      over = true;
      picture?.stop();
      void room.disconnect();
    },
  };
}

/** Records a track for a while. Gives the sound and how loud its loudest moment was (0 to 1). */
export async function listen(
  mic: MediaStreamTrack,
  ctx: AudioContext,
  ms: number,
): Promise<{ sound: AudioBuffer; loudest: number }> {
  const recorder = new MediaRecorder(new MediaStream([mic]));
  const parts: Blob[] = [];
  recorder.ondataavailable = (e) => parts.push(e.data);
  const done = new Promise((end) => (recorder.onstop = end));
  recorder.start();
  await wait(ms);
  recorder.stop();
  await done;
  const sound = await ctx.decodeAudioData(
    await new Blob(parts, { type: recorder.mimeType }).arrayBuffer(),
  );
  let loudest = 0;
  for (const v of sound.getChannelData(0)) loudest = Math.max(loudest, Math.abs(v));
  return { sound, loudest };
}
