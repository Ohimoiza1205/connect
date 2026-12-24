"use client";
import { useRef, useState, type PointerEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { NOT_THROUGH } from "@/lib/steady";
import { setPhoto } from "./person-photo";

/** The square people see while choosing, and the one that is sent, in pixels. */
const VIEW = 256;
const SEND = 512;
const MAX_ZOOM = 4;
const link = "min-h-11 font-medium text-accent hover:underline";

type Place = { zoom: number; x: number; y: number };
const START: Place = { zoom: 1, x: 0, y: 0 };

/** The picture always fills the circle: x and y are how far its middle is moved, in view pixels. */
function kept(image: ImageBitmap, p: Place): Place & { w: number; h: number } {
  const zoom = Math.min(MAX_ZOOM, Math.max(1, p.zoom));
  const scale = (VIEW / Math.min(image.width, image.height)) * zoom;
  const [w, h] = [image.width * scale, image.height * scale];
  const within = (v: number, size: number) => {
    const most = (size - VIEW) / 2;
    return Math.min(most, Math.max(-most, v));
  };
  return { zoom, x: within(p.x, w), y: within(p.y, h), w, h };
}

function draw(canvas: HTMLCanvasElement, image: ImageBitmap, place: Place) {
  const p = kept(image, place);
  const k = canvas.width / VIEW;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#fff";
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.imageSmoothingQuality = "high";
  c.drawImage(image, ((VIEW - p.w) / 2 + p.x) * k, ((VIEW - p.h) / 2 + p.y) * k, p.w * k, p.h * k);
}

/** Add, change or remove one's own photo. It is cut to a square here, before anything is sent. */
export function PhotoEditor({ me, has }: { me: string; has: boolean }) {
  const router = useRouter();
  const file = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const image = useRef<ImageBitmap | null>(null);
  const place = useRef<Place>(START);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const show = (next: Place) => {
    if (!image.current || !canvas.current) return;
    const { zoom, x, y } = kept(image.current, next);
    place.current = { zoom, x, y };
    setZoom(zoom);
    draw(canvas.current, image.current, place.current);
  };

  async function choose(chosen: File | undefined) {
    if (!chosen) return;
    setError(null);
    try {
      image.current?.close();
      image.current = await createImageBitmap(chosen, { imageOrientation: "from-image" });
    } catch {
      image.current = null;
      setError("This picture cannot be used. Try a JPG or PNG.");
      return;
    }
    dialog.current?.showModal();
    show(START);
  }

  async function save() {
    if (busy || !image.current) return;
    setBusy(true);
    setError(null);
    const out = document.createElement("canvas");
    out.width = out.height = SEND;
    draw(out, image.current, place.current);
    const blob = await new Promise<Blob | null>((done) => out.toBlob(done, "image/jpeg", 0.92));
    const body = new FormData();
    if (blob) body.set("file", blob, "photo.jpg");
    const res = await fetch("/api/me/photo", { method: "POST", body }).catch(() => null);
    const answer = (await res?.json().catch(() => null)) as { id?: string; error?: string } | null;
    setBusy(false);
    if (!res?.ok || !answer?.id) return setError(answer?.error ?? NOT_THROUGH);
    setPhoto(me, answer.id);
    dialog.current?.close();
    router.refresh();
  }

  async function remove() {
    const res = await fetch("/api/me/photo", { method: "DELETE" });
    if (!res.ok) throw new Error("not removed");
    setPhoto(me, null);
    router.refresh();
  }

  const move = (e: PointerEvent) => {
    if (!drag.current) return;
    const k = VIEW / e.currentTarget.getBoundingClientRect().width;
    const p = place.current;
    show({
      ...p,
      x: p.x + (e.clientX - drag.current.x) * k,
      y: p.y + (e.clientY - drag.current.y) * k,
    });
    drag.current = { x: e.clientX, y: e.clientY };
  };

  return (
    <div>
      <div className="flex flex-wrap gap-x-5">
        <button type="button" className={link} onClick={() => file.current?.click()}>
          {has ? "Change photo" : "Add a photo"}
        </button>
        {has ? (
          <ConfirmDelete
            action={remove}
            label="Remove photo"
            question="Remove your photo?"
            detail="People see your initials instead."
            verb="Remove"
            doing="Removing"
            failure="It was not removed."
            className={link}
          >
            Remove
          </ConfirmDelete>
        ) : null}
      </div>
      <input
        ref={file}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        aria-label="Choose a photo"
        tabIndex={-1}
        className="sr-only"
        onChange={(e) => {
          void choose(e.currentTarget.files?.[0]);
          // Choosing the same file again is a choice too.
          e.currentTarget.value = "";
        }}
      />
      <p role="alert" className="text-sm text-danger empty:hidden">
        {error}
      </p>
      <dialog
        ref={dialog}
        aria-labelledby="photo-h"
        className="dialog m-auto w-[min(22rem,calc(100%-2rem))] rounded-xl border border-border bg-raised p-6 text-text"
      >
        <h2 id="photo-h" className="text-xl font-semibold tracking-tight">
          Your photo
        </h2>
        <canvas
          ref={canvas}
          width={VIEW * 2}
          height={VIEW * 2}
          tabIndex={0}
          role="img"
          aria-label="Your photo. Move it with the arrow keys."
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { x: e.clientX, y: e.clientY };
          }}
          onPointerMove={move}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
          onKeyDown={(e) => {
            const step = {
              ArrowLeft: [-8, 0],
              ArrowRight: [8, 0],
              ArrowUp: [0, -8],
              ArrowDown: [0, 8],
            }[e.key];
            if (!step) return;
            e.preventDefault();
            const p = place.current;
            show({ ...p, x: p.x + step[0]!, y: p.y + step[1]! });
          }}
          className="mx-auto mt-5 size-64 max-w-full cursor-move touch-none rounded-full"
        />
        <label htmlFor="photo-zoom" className="mt-5 block font-medium">
          Zoom
        </label>
        <input
          id="photo-zoom"
          type="range"
          min={1}
          max={MAX_ZOOM}
          step={0.05}
          value={zoom}
          onChange={(e) => show({ ...place.current, zoom: Number(e.target.value) })}
          className="h-11 w-full"
        />
        <p className="text-sm text-text-2">
          People you share a class, call or conversation with see it.
        </p>
        <p role="alert" className="mt-2 text-sm text-danger empty:hidden">
          {error}
        </p>
        <div className="mt-5 flex flex-wrap gap-2.5">
          <Button size="lg" aria-disabled={busy} onClick={() => void save()}>
            {busy ? "Saving" : "Save photo"}
          </Button>
          <Button variant="secondary" size="lg" onClick={() => dialog.current?.close()}>
            Not now
          </Button>
        </div>
      </dialog>
    </div>
  );
}
