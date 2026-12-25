import { playNotes } from "./sound";

const tone = (notes: number[], loud: number) =>
  playNotes(notes.map((hz) => ({ hz, at: 0, long: 1, loud, held: true })));

/** Rings until the returned function is called: "in" for being called, "out" for calling. */
export function startRinging(way: "in" | "out"): () => void {
  const once = () => (way === "in" ? tone([440, 480], 0.08) : tone([425], 0.03));
  once();
  const t = setInterval(once, way === "in" ? 3000 : 4000);
  return () => clearInterval(t);
}
