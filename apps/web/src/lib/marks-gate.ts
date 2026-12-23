"use client";
import type { Draft } from "./draft";

/**
 * The marks on this page that are still on their way to the server. "Return" waits for them, so
 * a student never gets work back without the last thing the teacher wrote on it.
 */
const open = new Set<Draft<never>>();

export function watchMarks<T>(draft: Draft<T>): () => void {
  const d = draft as unknown as Draft<never>;
  open.add(d);
  return () => void open.delete(d);
}

/** Saves everything written on the work. False when some of it did not arrive. */
export async function marksAreSafe(): Promise<boolean> {
  const all = [...open];
  await Promise.all(all.map((d) => d.flush()));
  return all.every((d) => d.safe);
}
