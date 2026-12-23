"use client";
import { startTransition, useOptimistic } from "react";
import { cn } from "@/lib/cn";
import type { Theme } from "@/lib/theme";

const CHOICES: { value: Theme; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "Same as my device" },
];

/** Changes the look at once, then saves it. */
export function ThemePicker({
  theme,
  save,
}: {
  theme: Theme;
  save: (value: string) => Promise<void>;
}) {
  const [chosen, choose] = useOptimistic(theme);
  return (
    <fieldset>
      <legend className="mb-3 font-semibold">Colors</legend>
      <div className="grid grid-cols-3 gap-3">
        {CHOICES.map((c) => (
          <label
            key={c.value}
            className={cn(
              "cursor-pointer rounded-xl p-1.5 outline-offset-2 has-focus-visible:outline-2 has-focus-visible:outline-accent",
              chosen === c.value
                ? "ring-2 ring-accent"
                : "ring-1 ring-border hover:ring-border-strong",
            )}
          >
            <input
              type="radio"
              name="theme"
              value={c.value}
              checked={chosen === c.value}
              onChange={() =>
                startTransition(async () => {
                  choose(c.value);
                  await save(c.value);
                })
              }
              className="sr-only"
            />
            <span aria-hidden="true" className="flex h-24 overflow-hidden rounded-lg">
              {c.value !== "dark" ? <Preview dark={false} /> : null}
              {c.value !== "light" ? <Preview dark /> : null}
            </span>
            <span className="block px-1 pt-2.5 pb-1.5 text-center text-[0.9375rem] leading-tight font-medium">
              {c.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** A small picture of the app's own shell in that look. */
function Preview({ dark }: { dark: boolean }) {
  const [bg, side, line, accent] = dark
    ? ["#111317", "#1f232a", "#3a404a", "#6b9bff"]
    : ["#ffffff", "#eceef2", "#c9cdd4", "#1d5bd6"];
  return (
    <span className="flex flex-1 border border-border-subtle" style={{ background: bg }}>
      <span className="w-1/4" style={{ background: side }} />
      <span className="flex flex-1 flex-col gap-1.5 p-2.5">
        <span className="h-2 w-3/5 rounded-full" style={{ background: line }} />
        <span className="h-1.5 w-4/5 rounded-full" style={{ background: side }} />
        <span className="mt-auto h-3 w-2/5 rounded-sm" style={{ background: accent }} />
      </span>
    </span>
  );
}
