"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { Drawing } from "@/components/site/lesson/drawing";
import { penPath } from "@/components/site/lesson/drawing-model";
import { scenes } from "@/components/site/lesson/scenes";
import "@/components/site/site.css";
import { Button, buttonVariants } from "@/components/ui/button";
import { forgetDrawing } from "@/lib/keep-drawing";
import { readDrawing, type KeptDrawing } from "@/lib/kept-drawing";
import { keepDrawingAsBoard } from "@/server/actions/kept-drawing";

// Read once per visit to this page, because reading also clears what is too old.
let cache: KeptDrawing | null | undefined;
const never = () => {
  cache = readDrawing();
  return () => {
    cache = undefined;
  };
};

export function KeepDrawing() {
  const router = useRouter();
  const stored = useSyncExternalStore(
    never,
    () => (cache === undefined ? (cache = readDrawing()) : cache),
    () => undefined,
  );
  const [gone, setGone] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (gone) heading.current?.focus();
  }, [gone]);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  if (stored === undefined) return null;
  const drawing = gone ? null : stored;

  if (!drawing) {
    return (
      <div className="max-w-xl space-y-5">
        <h1
          ref={heading}
          tabIndex={-1}
          className="text-[1.75rem] leading-tight font-semibold tracking-tight outline-none"
        >
          No drawing is waiting here
        </h1>
        <p className="text-text-2">
          Drawings from the home page wait for an hour, in the tab they were made in.
        </p>
        <Link href="/boards" className={buttonVariants({ size: "lg" })}>
          Go to Whiteboards
        </Link>
      </div>
    );
  }

  const scene = scenes[drawing.scene];
  const save = () =>
    start(async () => {
      setError(null);
      const result = await keepDrawingAsBoard(drawing).catch(() => null);
      if (result?.ok) {
        forgetDrawing();
        router.push(`/boards/${result.id}`);
      } else {
        setError(result?.message ?? "That did not work. Check your connection and try again.");
      }
    });

  return (
    <div className="max-w-2xl">
      <h1 className="text-[1.75rem] leading-tight font-semibold tracking-tight">
        Is this your drawing?
      </h1>
      <p className="mt-2 text-text-2">
        Save it and it becomes a whiteboard you can change, share and draw on with others.
      </p>
      <div className="mt-6 aspect-[512/412] overflow-hidden rounded-xl border border-border-subtle bg-white">
        <Drawing
          scene={scene}
          slices={drawing.slices}
          strokes={drawing.strokes.map((s, id) => {
            const points = s.map(([x, y]) => ({ x, y }));
            return { id, points, d: penPath(points) };
          })}
        />
      </div>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button size="lg" aria-disabled={busy} onClick={busy ? undefined : save}>
          {busy ? "Saving" : "Save to my whiteboards"}
        </Button>
        <Button
          size="lg"
          variant="secondary"
          aria-disabled={busy}
          onClick={() => {
            if (busy) return;
            forgetDrawing();
            setGone(true);
          }}
        >
          Not mine, remove it
        </Button>
      </div>
      <p role="alert" className="mt-3 text-sm text-danger">
        {error}
      </p>
    </div>
  );
}
