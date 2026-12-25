"use client";
import { startTransition, useOptimistic, useState } from "react";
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
  const [failed, setFailed] = useState(false);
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
      <p role="status" className="mt-2 text-sm text-danger empty:hidden">
        {failed ? "Not saved. Check your connection." : ""}
      </p>
    </fieldset>
  );
}

/** A small picture of the app's own shell in that look. */
function Preview({ dark }: { dark: boolean }) {
  const [bg, side, line, accent] = dark
    ? ["#14171d", "#0b0d11", "#4a5363", "#6b9bff"]
    : ["#ffffff", "#eef1f6", "#b9c1cf", "#1d5bd6"];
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
