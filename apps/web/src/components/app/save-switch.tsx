"use client";
import { useOptimistic, useState, useTransition } from "react";

/** One choice, saved the moment it is changed: it does not need a button of its own. */
export function SaveSwitch({
  label,
  on,
  save,
}: {
  label: string;
  on: boolean;
  save: (on: boolean) => Promise<void>;
}) {
  const [shown, setShown] = useOptimistic(on);
  const [said, setSaid] = useState("");
  const [failed, setFailed] = useState(false);
  const [, start] = useTransition();
  return (
    <div>
      <label className="flex min-h-13 cursor-pointer items-center justify-between gap-4">
        <span>{label}</span>
        <input
          type="checkbox"
          role="switch"
          checked={shown}
          onChange={(e) => {
            const next = e.target.checked;
            setSaid("");
            setFailed(false);
            start(async () => {
              setShown(next);
              try {
                await save(next);
                setSaid("Saved");
              } catch {
                setFailed(true);
              }
            });
          }}
          className="peer sr-only"
        />
        <span
          aria-hidden="true"
          className="relative h-7 w-12 shrink-0 rounded-full bg-border-strong outline-offset-2 transition-colors peer-checked:bg-accent peer-focus-visible:outline-2 peer-focus-visible:outline-accent after:absolute after:top-1 after:left-1 after:size-5 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-5 forced-colors:border"
        />
      </label>
      {/* The switch itself shows that it worked; only a failure needs words on the screen. */}
      <p role="status" className={failed ? "text-sm text-danger" : "sr-only"}>
        {failed ? "Not saved. Check your connection." : said}
      </p>
    </div>
  );
}
