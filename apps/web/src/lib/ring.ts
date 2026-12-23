/** Short two-tone rings, made in the browser. Browsers may keep them silent until a click. */
let ctx: AudioContext | null = null;

function tone(freqs: number[], seconds: number, volume: number) {
  try {
    ctx ??= new AudioContext();
  } catch {
    return;
  }
  const now = ctx.currentTime;
  for (const f of freqs) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(volume, now + 0.05);
    g.gain.setValueAtTime(volume, now + seconds - 0.1);
    g.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    o.connect(g).connect(ctx.destination);
    o.start(now);
    o.stop(now + seconds + 0.05);
  }
}

/** Rings until the returned function is called: "in" for being called, "out" for calling. */
export function startRinging(way: "in" | "out"): () => void {
  const once = () => (way === "in" ? tone([440, 480], 1, 0.08) : tone([425], 1, 0.03));
  once();
  const t = setInterval(once, way === "in" ? 3000 : 4000);
  return () => clearInterval(t);
}
