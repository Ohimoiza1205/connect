"use client";
import { useRef, type ClipboardEvent, type KeyboardEvent } from "react";
import { cn } from "@/lib/cn";

export const CODE_LENGTH = 6;

/**
 * Six boxes for a sign-in code. Typing moves to the next box, Backspace moves back, and pasting
 * fills every box (D-016). Each box has its own label for screen readers.
 */
export function CodeInput({
  digits,
  onChange,
  invalid,
  disabled,
  shakeKey,
}: {
  digits: string[];
  onChange: (digits: string[]) => void;
  invalid?: boolean;
  disabled?: boolean;
  /** Changes when the boxes should shake (a wrong code). */
  shakeKey?: number;
}) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const focus = (i: number) => refs.current[Math.max(0, Math.min(CODE_LENGTH - 1, i))]?.focus();

  const fill = (start: number, text: string) => {
    const chars = text
      .replace(/\D/g, "")
      .slice(0, CODE_LENGTH - start)
      .split("");
    if (!chars.length) return;
    const next = [...digits];
    chars.forEach((c, k) => (next[start + k] = c));
    onChange(next);
    focus(start + chars.length);
  };

  const onKeyDown = (i: number) => (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[i] && i > 0) {
      e.preventDefault();
      const next = [...digits];
      next[i - 1] = "";
      onChange(next);
      focus(i - 1);
    } else if (e.key === "ArrowLeft") focus(i - 1);
    else if (e.key === "ArrowRight") focus(i + 1);
  };

  const onPaste = (i: number) => (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    fill(i, e.clipboardData.getData("text"));
  };

  return (
    <div
      key={shakeKey}
      role="group"
      aria-label="6-digit code"
      className={cn("grid grid-cols-6 gap-2", shakeKey ? "connect-shake" : undefined)}
    >
      {Array.from({ length: CODE_LENGTH }, (_, i) => (
        <input
          key={i}
          id={`code-${i + 1}`}
          ref={(el) => {
            refs.current[i] = el;
          }}
          value={digits[i] ?? ""}
          onChange={(e) => {
            const value = e.target.value.replace(/\D/g, "");
            if (value.length > 1) return fill(i, value);
            const next = [...digits];
            next[i] = value;
            onChange(next);
            if (value) focus(i + 1);
          }}
          onKeyDown={onKeyDown(i)}
          onPaste={onPaste(i)}
          onFocus={(e) => e.target.select()}
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          pattern="[0-9]*"
          maxLength={CODE_LENGTH}
          disabled={disabled}
          aria-label={`Digit ${i + 1}`}
          aria-invalid={invalid || undefined}
          className={cn(
            "h-16 w-full min-w-0 rounded-lg border border-border-strong bg-raised text-center text-[26px] font-semibold outline-none transition-colors focus:border-accent focus:ring-3 focus:ring-accent/20",
            digits[i] && "connect-pop border-accent bg-accent-subtle",
            invalid && "border-danger bg-danger-subtle",
          )}
        />
      ))}
    </div>
  );
}
