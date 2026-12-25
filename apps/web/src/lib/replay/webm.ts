/**
 * The sound of a lesson replay (D-095). A browser records a voice in pieces: a new WebM file each
 * time recording starts again, with no length and no index, and cut short if the page was closed.
 * Here they become one file that can be started anywhere, with silence where nothing was recorded.
 * The Opus packets themselves are not touched.
 */

export type Packet = { t: number; data: Uint8Array };

const ID = {
  ebml: 0x1a45dfa3,
  segment: 0x18538067,
  info: 0x1549a966,
  scale: 0x2ad7b1,
  tracks: 0x1654ae6b,
  track: 0xae,
  codec: 0x86,
  cluster: 0x1f43b675,
  time: 0xe7,
  group: 0xa0,
  block: 0xa1,
  simple: 0xa3,
};
/** Elements whose contents are read one by one. */
const OPEN = new Set([ID.segment, ID.info, ID.tracks, ID.track, ID.cluster, ID.group]);

/** A number with its length in front. Null when it is cut off. `all` means "size not known". */
function varint(b: Uint8Array, at: number, keepMarker: boolean) {
  const first = b[at];
  if (!first) return null;
  const length = Math.clz32(first) - 23;
  if (length > 8 || at + length > b.length) return null;
  let value = keepMarker ? first : first & (0xff >> length);
  let all = (first & (0xff >> length)) === 0xff >> length;
  for (let i = 1; i < length; i++) {
    value = value * 256 + b[at + i]!;
    if (b[at + i] !== 0xff) all = false;
  }
  return { value, length, all };
}

const uint = (b: Uint8Array) => b.reduce((n, x) => n * 256 + x, 0);

/** Every Opus packet in a WebM file, with its time in milliseconds. Reads as far as it goes. */
export function readPackets(file: Uint8Array): Packet[] {
  const packets: Packet[] = [];
  let at = 0;
  let scale = 1_000_000;
  let cluster = 0;
  if (varint(file, 0, true)?.value !== ID.ebml) return [];
  while (at < file.length) {
    const id = varint(file, at, true);
    const size = id && varint(file, at + id.length, false);
    if (!id || !size) break;
    at += id.length + size.length;
    if (OPEN.has(id.value)) continue;
    if (size.all || at + size.value > file.length) break;
    const body = file.subarray(at, at + size.value);
    at += size.value;
    if (id.value === ID.scale) scale = uint(body) || scale;
    else if (id.value === ID.time) cluster = uint(body);
    else if (id.value === ID.codec) {
      if (new TextDecoder().decode(body).replace(/\0+$/, "") !== "A_OPUS") return [];
    } else if (id.value === ID.simple || id.value === ID.block) {
      const track = varint(body, 0, false);
      // Several packets in one block ("lacing") is never used by browsers for sound.
      if (!track || body.length < track.length + 4 || (body[track.length + 2]! & 0x06) !== 0)
        continue;
      const rel = ((body[track.length]! << 24) | (body[track.length + 1]! << 16)) >> 16;
      const data = body.subarray(track.length + 3);
      packets.push({ t: ((cluster + rel) * scale) / 1e6, data });
    }
  }
  return packets;
}

const SILK = [10, 20, 40, 60];
const CELT = [2.5, 5, 10, 20];
/** How long one Opus packet sounds, in milliseconds (RFC 6716, 3.1). 0 when it is not valid. */
export function packetMs(p: Uint8Array): number {
  const toc = p[0];
  if (toc === undefined) return 0;
  const config = toc >> 3;
  const frame =
    config < 12 ? SILK[config & 3]! : config < 16 ? [10, 20][config & 1]! : CELT[config & 3]!;
  const code = toc & 3;
  const frames = code === 0 ? 1 : code < 3 ? 2 : (p[1] ?? 0) & 0x3f;
  const ms = frame * frames;
  return ms > 0 && ms <= 120 ? ms : 0;
}

/** Six empty frames of 20 ms, one channel. */
const SILENCE = Uint8Array.of(0xfb, 0x06, 0xff, 0xfe, 0xff, 0xfe, 0xff, 0xfe, 0xff, 0xfe, 0xff, 0xfe, 0xff, 0xfe); // prettier-ignore
const SILENCE_MS = 120;
const SHORT_SILENCE = Uint8Array.of(0xf8, 0xff, 0xfe);
/** Clocks differ a little: this much is let go before anything is filled in or left out. */
const SLACK_MS = 60;

/** One voice from beginning to end, with nothing missing and nothing twice. */
export function layOut(runs: readonly Packet[], durationMs: number): Packet[] {
  const out: Packet[] = [];
  let end = 0;
  const quietUntil = (t: number) => {
    while (t - end >= SILENCE_MS) {
      out.push({ t: end, data: SILENCE });
      end += SILENCE_MS;
    }
    while (t - end >= 20) {
      out.push({ t: end, data: SHORT_SILENCE });
      end += 20;
    }
  };
  for (const p of [...runs].sort((a, b) => a.t - b.t)) {
    const ms = packetMs(p.data);
    if (ms === 0 || p.t < end - SLACK_MS || p.t > durationMs) continue;
    if (p.t > end + SLACK_MS) quietUntil(p.t);
    out.push({ t: end, data: p.data });
    end += ms;
  }
  quietUntil(durationMs);
  return out;
}

/** How loud each second was, from 0 to 9: a packet of silence is small, one of speech is not. */
export function loudness(packets: readonly Packet[], durationMs: number): string {
  const bytes = new Array<number>(Math.max(1, Math.ceil(durationMs / 1000))).fill(0);
  for (const p of packets) {
    const s = Math.floor(p.t / 1000);
    if (s < bytes.length) bytes[s]! += p.data.length;
  }
  // 24,000 bits a second is 3,000 bytes. Room noise takes less than a quarter of that.
  return bytes.map((b) => Math.min(9, Math.max(0, Math.round((b - 700) / 230)))).join("");
}

function bytesOf(n: number, length: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < length; i++) {
    out.unshift(n % 256);
    n = Math.floor(n / 256);
  }
  return out;
}
const idBytes = (id: number) =>
  bytesOf(id, id > 0xffffff ? 4 : id > 0xffff ? 3 : id > 0xff ? 2 : 1);
/** Sizes always take eight bytes here, so that everything has its place before it is written. */
const sizeBytes = (n: number) => [0x01, ...bytesOf(n, 7)];

function element(id: number, body: Uint8Array | number[]): Uint8Array {
  return Uint8Array.from([...idBytes(id), ...sizeBytes(body.length), ...body]);
}
const text = (s: string) => [...s].map((c) => c.charCodeAt(0));
const float = (n: number) => [...new Uint8Array(new Float64Array([n]).buffer)].reverse();
const join = (parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
};

const CLUSTER_MS = 5000;

/** Writes packets that follow each other as a WebM file with a length and an index. */
export function writeWebm(packets: readonly Packet[], durationMs: number): Uint8Array {
  const clusters: { t: number; body: Uint8Array }[] = [];
  let i = 0;
  while (i < packets.length) {
    const t = Math.round(packets[i]!.t);
    const blocks: Uint8Array[] = [element(0xe7, bytesOf(t, 4))];
    for (; i < packets.length && packets[i]!.t < t + CLUSTER_MS; i++) {
      const p = packets[i]!;
      const head = [...idBytes(ID.simple), ...sizeBytes(p.data.length + 4), 0x81];
      blocks.push(Uint8Array.from([...head, ...bytesOf(Math.round(p.t) - t, 2), 0x80]), p.data);
    }
    const inside = join(blocks);
    const head = Uint8Array.from([...idBytes(ID.cluster), ...sizeBytes(inside.length)]);
    clusters.push({ t, body: join([head, inside]) });
  }
  const info = element(
    ID.info,
    join([
      element(ID.scale, bytesOf(1_000_000, 4)),
      element(0x4489, float(durationMs)),
      element(0x4d80, text("Connect")),
      element(0x5741, text("Connect")),
    ]),
  );
  const opusHead = [...text("OpusHead"), 1, 1, 0x38, 0x01, 0x80, 0xbb, 0, 0, 0, 0, 0];
  const audio = join([element(0xb5, float(48_000)), element(0x9f, [1])]);
  const track = join([
    element(0xd7, [1]),
    element(0x73c5, [1]),
    element(0x9c, [0]),
    element(0x83, [2]),
    element(ID.codec, text("A_OPUS")),
    element(0x63a2, opusHead),
    element(0x56aa, bytesOf(6_500_000, 4)),
    element(0x56bb, bytesOf(80_000_000, 4)),
    element(0xe1, audio),
  ]);
  const tracks = element(ID.tracks, element(ID.track, track));
  const cue = (t: number, position: number) =>
    element(
      0xbb,
      join([
        element(0xb3, bytesOf(t, 4)),
        element(0xb7, join([element(0xf7, [1]), element(0xf1, bytesOf(position, 6))])),
      ]),
    );
  const cuesLength = idBytes(0x1c53bb6b).length + 8 + clusters.length * cue(0, 0).length;
  let position = info.length + tracks.length + cuesLength;
  const cues = element(
    0x1c53bb6b,
    join(
      clusters.map((c) => {
        const at = position;
        position += c.body.length;
        return cue(c.t, at);
      }),
    ),
  );
  const header = element(
    ID.ebml,
    join([
      element(0x4286, [1]),
      element(0x42f7, [1]),
      element(0x42f2, [4]),
      element(0x42f3, [8]),
      element(0x4282, text("webm")),
      element(0x4287, [4]),
      element(0x4285, [2]),
    ]),
  );
  return join([
    header,
    Uint8Array.from([...idBytes(ID.segment), ...sizeBytes(position)]),
    info,
    tracks,
    cues,
    ...clusters.map((c) => c.body),
  ]);
}
