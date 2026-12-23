"use client";
import { useOptimistic, useState, useTransition } from "react";
import { cn } from "@/lib/cn";
import type { Letters } from "@/lib/theme";

const CHOICES: { value: Letters; label: string; size: string }[] = [
  { value: "normal", label: "Normal", size: "text-[16px]" },
  { value: "large", label: "Large", size: "text-[21px]" },
  { value: "larger", label: "Larger", size: "text-[27px]" },
];

/** Changes the size of everything at once, then saves it. */
export function LettersPicker({
  letters,
  save,
}: {
  letters: Letters;
  save: (value: string) => Promise<void>;
}) {
  const [chosen, choose] = useOptimistic(letters);
  const [failed, setFailed] = useState(false);
  const [, startTransition] = useTransition();
  return (
    <fieldset>
      <legend className="mb-3 font-semibold">Text size</legend>
      <div className="grid grid-cols-3 overflow-hidden rounded-xl border border-border-strong">
        {CHOICES.map((c) => (
          <label
            key={c.value}
            className={cn(
              "flex cursor-pointer flex-col items-center border-l border-border-strong px-1 pt-2 pb-3 first:border-l-0",
              "-outline-offset-3 has-focus-visible:outline-2 has-focus-visible:outline-accent",
              chosen === c.value ? "bg-accent-subtle text-accent" : "hover:bg-surface",
            )}
          >
            <input
              type="radio"
              name="letters"
              value={c.value}
              checked={chosen === c.value}
              onChange={() =>
                startTransition(async () => {
                  setFailed(false);
                  choose(c.value);
                  try {
                    await save(c.value);
                  } catch {
                    setFailed(true);
                  }
                })
              }
              className="sr-only"
            />
            <span aria-hidden="true" className={cn("flex h-11 items-center font-medium", c.size)}>
              Aa
            </span>
            <span className="text-[15px] leading-tight font-medium">{c.label}</span>
          </label>
        ))}
      </div>
      <p role="status" className="mt-2 text-sm text-danger empty:hidden">
        {failed ? "Not saved. Check your connection." : ""}
      </p>
    </fieldset>
  );
}
