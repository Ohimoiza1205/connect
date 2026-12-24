"use client";
import { useEffect, useSyncExternalStore } from "react";

/**
 * Photos of people, asked for together and shown over their initials (D-092). A list of thirty
 * people is one question, and whoever has no photo, or none this person may see, keeps initials.
 */
const KEEP_MS = 5 * 60_000;
const AT_ONCE = 100;
/** Photo id, or null when there is none to show. */
const known = new Map<string, { photo: string | null; at: number }>();
const wanted = new Set<string>();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | undefined;
let shown = false;

const tell = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

async function ask() {
  timer = undefined;
  if (!shown) return;
  const ids = [...wanted].slice(0, AT_ONCE);
  if (ids.length === 0) return;
  ids.forEach((id) => wanted.delete(id));
  if (wanted.size > 0) timer = setTimeout(() => void ask(), 0);
  const res = await fetch("/api/photos", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ids }),
  }).catch(() => null);
  // Without an answer they keep what they had, and are asked for again the next time.
  if (!res?.ok) return;
  const { photos } = (await res.json().catch(() => ({ photos: {} }))) as {
    photos: Record<string, string>;
  };
  for (const id of ids) known.set(id, { photo: photos[id] ?? null, at: Date.now() });
  tell();
}

function want(id: string) {
  const k = known.get(id);
  if (k && Date.now() - k.at < KEEP_MS) return;
  wanted.add(id);
  if (shown) timer ??= setTimeout(() => void ask(), 20);
}

/** On pages for signed-in people. Elsewhere, such as in Admin, everyone keeps their initials. */
export function ShowPhotos() {
  useEffect(() => {
    shown = true;
    if (wanted.size > 0) timer ??= setTimeout(() => void ask(), 20);
    tell();
    return () => {
      shown = false;
      tell();
    };
  }, []);
  return null;
}

/** One's own photo just changed: every place shows it at once. */
export function setPhoto(userId: string, photo: string | null) {
  known.set(userId, { photo, at: Date.now() });
  tell();
}

export function PersonPhoto({ id }: { id: string }) {
  const photo = useSyncExternalStore(
    subscribe,
    () => (shown ? (known.get(id)?.photo ?? null) : null),
    () => null,
  );
  useEffect(() => want(id), [id]);
  if (!photo) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/api/photos/${photo}`}
      alt=""
      draggable={false}
      className="absolute inset-0 size-full object-cover"
      // Removed in the meantime: the initials are still underneath.
      onError={(e) => {
        e.currentTarget.style.display = "none";
      }}
    />
  );
}
