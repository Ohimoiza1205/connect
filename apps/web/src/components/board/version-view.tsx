"use client";
import { Button } from "@/components/ui/button";
import { useEffect, useEffectEvent, useRef, useState } from "react";

/** The whiteboard as it was, over the one that is there now. Looking changes nothing. */
export function VersionView({
  src,
  date,
  busy,
  onRestore,
  onClose,
}: {
  src: string;
  date: string;
  busy: boolean;
  onRestore: () => void;
  onClose: () => void;
}) {
  const [state, setState] = useState<{ url: string } | "opening" | "empty" | "failed">("opening");
  const back = useRef<HTMLButtonElement>(null);
  const close = useEffectEvent(onClose);
  // Half way through restoring, going back would only look like stopping it.
  const busyNow = useEffectEvent(() => busy);

  useEffect(() => {
    const stop = new AbortController();
    let url: string | null = null;
    fetch(src, { signal: stop.signal })
      .then(async (res) => {
        if (!res.ok) {
          const { error } = (await res.json().catch(() => ({}))) as { error?: string };
          return setState(error === "empty" ? "empty" : "failed");
        }
        const picture = await res.blob();
        if (stop.signal.aborted) return;
        url = URL.createObjectURL(picture);
        setState({ url });
      })
      .catch(() => {
        if (!stop.signal.aborted) setState("failed");
      });
    return () => {
      stop.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [src]);

  useEffect(() => {
    const opener = document.activeElement;
    back.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busyNow()) close();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      // On a phone the list is back a moment later. Another version may be open by then.
      setTimeout(() => {
        if (document.activeElement === document.body && opener instanceof HTMLElement)
          opener.focus();
      });
    };
  }, []);

  return (
    <section
      aria-label={`The whiteboard on ${date}`}
      className="absolute inset-0 z-20 flex flex-col bg-white"
    >
      <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-8" tabIndex={0}>
        {typeof state === "object" ? (
          // eslint-disable-next-line @next/next/no-img-element -- drawn for this person, never cached
          <img
            src={state.url}
            alt={`What was on the whiteboard on ${date}`}
            className="mx-auto block h-auto w-full max-w-4xl"
          />
        ) : (
          <p role="status" className="grid h-full place-items-center text-center text-black/70">
            {state === "opening"
              ? "Opening"
              : state === "empty"
                ? "Nothing was on the whiteboard then."
                : "This version cannot be shown here. It can still be restored."}
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2.5 border-t border-border-subtle bg-bg px-4 py-3 max-sm:[&>button]:grow">
        <div className="mr-auto max-sm:basis-full">
          <p className="font-medium">{date}</p>
          <p className="text-sm text-text-2">
            Restoring changes it for everyone. What is there now is saved first.
          </p>
        </div>
        <Button ref={back} variant="secondary" size="lg" disabled={busy} onClick={onClose}>
          Back to now
        </Button>
        <Button size="lg" disabled={busy} onClick={onRestore}>
          Restore this version
        </Button>
      </div>
    </section>
  );
}
