"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

type Offer = { editedAt: string };
type Shown = { at: string; url: string };

const WIDTH = 2400;

/** The picture as a PNG, made here from exactly what is on the screen. */
async function toPng(url: string): Promise<Blob | null> {
  const img = new Image(WIDTH, (WIDTH * 3) / 4);
  img.src = url;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = img.width;
  canvas.height = img.height;
  const g = canvas.getContext("2d");
  if (!g) return null;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.drawImage(img, 0, 0, canvas.width, canvas.height);
  return new Promise((done) => canvas.toBlob(done, "image/png"));
}

/**
 * After a class meeting: the whiteboard as a picture, and one button that gives it to the class,
 * so whoever was away has it too. The teacher always sees it first (D-055).
 */
export function ShareLesson({
  classId,
  className,
  offer,
  fresh = false,
  style,
}: {
  classId: string;
  className: string;
  offer?: Offer;
  /** Straight after a call: the last strokes may still be on their way to the server. */
  fresh?: boolean;
  style?: string;
}) {
  const router = useRouter();
  const [shown, setShown] = useState<Shown | null>(null);
  const [state, setState] = useState<"idle" | "busy" | "done" | "away">("idle");
  const [error, setError] = useState<string | null>(null);
  const [news, setNews] = useState("");
  /** The picture on the screen is the one that is sent: it is not changed under a press. */
  const sharing = useRef(false);
  const seen = useRef<string | null>(null);
  const url = `/api/classes/${classId}/lesson`;

  /** Looks at what there is now, and shows its picture. */
  const look = useCallback(
    async (known?: string) => {
      const found =
        known ??
        (
          (await fetch(url)
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null)) as { offer: Offer | null } | null
        )?.offer?.editedAt;
      if (!found) {
        // Another teacher shared it or put it aside meanwhile.
        if (!known) setShown(null);
        return;
      }
      if (sharing.current || found === seen.current) return;
      const res = await fetch(`${url}?at=${encodeURIComponent(found)}`).catch(() => null);
      if (!res?.ok) return;
      const picture = URL.createObjectURL(await res.blob());
      if (sharing.current) return URL.revokeObjectURL(picture);
      if (seen.current) setNews("The picture now has the last strokes too.");
      seen.current = found;
      setShown((old) => {
        if (old) URL.revokeObjectURL(old.url);
        return { at: found, url: picture };
      });
    },
    [url],
  );

  const known = offer?.editedAt;
  useEffect(() => {
    const at = fresh ? [300, 5000, 13_000] : [0];
    const timers = at.map((ms) => setTimeout(() => void look(known), ms));
    return () => timers.forEach(clearTimeout);
  }, [fresh, known, look]);

  async function share() {
    if (!shown) return;
    setState("busy");
    sharing.current = true;
    setError(null);
    try {
      const png = await toPng(shown.url);
      if (!png) throw new Error("no picture");
      const now = new Date();
      const day = new Intl.DateTimeFormat("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
      }).format(now);
      const data = new FormData();
      data.set("title", `Whiteboard, ${day}`);
      data.set("file", new File([png], `Whiteboard ${day}.png`, { type: "image/png" }));
      const res = await fetch(`${url}?at=${encodeURIComponent(shown.at)}`, {
        method: "POST",
        body: data,
      });
      if (res.ok) {
        setState("done");
        router.refresh();
        return;
      }
      setState("idle");
      sharing.current = false;
      if (res.status === 409) {
        setError("The whiteboard has changed. Look at it again before you share it.");
        await look();
        return;
      }
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      setError(body.error ?? "It could not be shared. Try again.");
    } catch {
      sharing.current = false;
      setState("idle");
      setError("It could not be shared. Check your connection and try again.");
    }
  }

  async function putAway() {
    if (!shown) return;
    setState("away");
    await fetch(`${url}?at=${encodeURIComponent(shown.at)}`, { method: "DELETE" }).catch(
      () => null,
    );
  }

  if (state === "done") {
    return (
      <section aria-label="Whiteboard from today" className={style}>
        <p role="status" className="font-medium">
          Shared with {className}.{" "}
          {fresh ? (
            <Link
              href={`/classes/${classId}/classwork`}
              className="text-accent underline-offset-4 hover:underline"
            >
              It is under Classwork
            </Link>
          ) : (
            "It is in the list below."
          )}
        </p>
      </section>
    );
  }
  if (!shown || state === "away") return null;
  return (
    <section aria-labelledby="lesson-h" className={cn("connect-step", style)}>
      <h2 id="lesson-h" className="text-lg font-semibold tracking-tight">
        Whiteboard from today
      </h2>
      <p className="mt-1 max-w-prose text-text-2">
        Everyone in {className} gets this picture, even those who were away. Look at it first: it
        shows everything on the board.
      </p>
      <a
        href={shown.url}
        target="_blank"
        rel="noreferrer"
        className="mt-4 block max-w-[30rem] overflow-hidden rounded-lg border border-border bg-white hover:border-accent"
      >
        {/* Made by our own server for this person; the image component would only copy it. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={shown.url}
          alt="The whiteboard. Press to see it large in a new tab."
          className="aspect-[4/3] w-full object-contain"
        />
      </a>
      <p role="status" className="mt-2 text-sm text-text-2 empty:hidden">
        {news}
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <Button size="lg" disabled={state === "busy"} onClick={() => void share()}>
          {state === "busy" ? "Sharing" : `Share with ${className}`}
        </Button>
        {fresh ? null : (
          <Button
            size="lg"
            variant="ghost"
            disabled={state === "busy"}
            onClick={() => void putAway()}
          >
            Not this time
          </Button>
        )}
      </div>
      <p role="status" className="mt-2 text-sm text-danger empty:hidden">
        {error}
      </p>
    </section>
  );
}
