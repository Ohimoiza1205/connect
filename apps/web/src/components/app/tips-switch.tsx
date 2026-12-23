"use client";
import { useOptimistic, useState, useTransition } from "react";

/** Saved the moment it is changed: one box does not need a button of its own. */
export function TipsSwitch({ on, save }: { on: boolean; save: (data: FormData) => Promise<void> }) {
  const [shown, setShown] = useOptimistic(on);
  const [said, setSaid] = useState("");
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap items-center gap-x-4">
      <label className="flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          checked={shown}
          disabled={pending}
          onChange={(e) => {
            const next = e.target.checked;
            const data = new FormData();
            if (next) data.set("tips", "on");
            start(async () => {
              setShown(next);
              try {
                await save(data);
                setSaid("Saved");
              } catch {
                setSaid("Not saved. Check your connection.");
              }
            });
          }}
          className="size-5 shrink-0 accent-accent"
        />
        Show short tips about features I have not tried
      </label>
      <span role="status" className="text-sm text-text-2">
        {said}
      </span>
    </div>
  );
}
