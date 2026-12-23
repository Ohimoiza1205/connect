"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { CallIcon, type IconName } from "./icons";

export type Tool = {
  icon: IconName;
  label: string;
  onClick: () => void;
  /** On or off, for a button whose name stays the same. */
  pressed?: boolean;
  /** The same look for a button whose name already says it: "Unmute, pressed" says two things. */
  on?: boolean;
  /** Muted, camera off, recording: a state the person must not overlook. */
  warn?: boolean;
  badge?: number;
  keys?: string;
};

const toolClass =
  "relative flex h-14 shrink-0 flex-col items-center justify-center gap-1 rounded-lg text-xs whitespace-nowrap hover:bg-white/10 flat:h-11 flat:gap-0";

export function ToolButton(props: Tool & { className?: string }) {
  return (
    <button
      type="button"
      aria-pressed={props.pressed}
      aria-keyshortcuts={props.keys}
      title={props.keys ? `${props.label} (${props.keys.replace("Control", "Ctrl")})` : undefined}
      onClick={props.onClick}
      className={`${toolClass} min-w-12 flex-1 @3xl/bar:w-[4.75rem] @3xl/bar:flex-none ${
        props.warn
          ? "bg-[#5c2b29] text-[#f6aea9] hover:bg-[#6d3532]"
          : props.pressed || props.on
            ? "bg-[#33415c] text-[#c6dafc]"
            : ""
      } ${props.className ?? ""}`}
    >
      <CallIcon name={props.icon} size={24} />
      <span>{props.label}</span>
      {props.badge ? <Badge n={props.badge} /> : null}
    </button>
  );
}

function Badge({ n, className = "" }: { n: number; className?: string }) {
  return (
    <span
      className={`${className} absolute top-1 left-1/2 ml-1.5 min-w-4.5 rounded-full bg-[#8ab4f8] px-1 text-center text-[0.6875rem] leading-4.5 font-semibold text-[#10243f]`}
    >
      {n}
      <span className="sr-only"> new</span>
    </span>
  );
}

/**
 * A toolbar button with a list above it. On a phone the list is a sheet at the bottom of the
 * screen. Escape, a press outside and choosing something close it; focus returns to the button.
 */
export function ToolMenu({
  icon,
  label,
  badge,
  badgeClass = "",
  className,
  children,
  align = "center",
}: {
  icon: IconName;
  label: string;
  badge?: number;
  badgeClass?: string;
  className?: string;
  align?: "center" | "end";
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    root.current?.querySelector<HTMLElement>("[data-menu] button")?.focus();
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      const items = [
        ...(root.current?.querySelectorAll<HTMLElement>("[data-menu] button") ?? []),
      ].filter((el) => el.offsetParent !== null);
      const at = items.indexOf(document.activeElement as HTMLElement);
      const next = at + (e.key === "ArrowDown" ? 1 : -1);
      items[(next + items.length) % items.length]?.focus();
      e.preventDefault();
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", key);
    };
  }, [open]);
  return (
    <div ref={root} className="relative flex min-w-12 @max-3xl/bar:flex-1">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`${toolClass} min-w-12 flex-1 @3xl/bar:w-[4.75rem] @3xl/bar:flex-none ${className ?? ""} ${open && !className ? "bg-white/10" : ""}`}
      >
        <CallIcon name={icon} size={24} />
        <span>{label}</span>
        {badge ? <Badge n={badge} className={badgeClass} /> : null}
      </button>
      {open ? (
        <div
          data-menu
          onClick={(e) => {
            if ((e.target as HTMLElement).closest("button")) {
              setOpen(false);
              button.current?.focus();
            }
          }}
          className={`z-30 max-h-[70dvh] overflow-y-auto border border-[#44474c] bg-[#2d2f33] p-2 shadow-[0_8px_30px_rgba(0,0,0,0.5)] @max-3xl/bar:fixed @max-3xl/bar:inset-x-0 @max-3xl/bar:bottom-0 @max-3xl/bar:rounded-t-xl @max-3xl/bar:pb-[calc(0.5rem+env(safe-area-inset-bottom))] @3xl/bar:absolute @3xl/bar:bottom-full @3xl/bar:mb-2 @3xl/bar:w-72 @3xl/bar:rounded-xl ${align === "end" ? "@3xl/bar:right-0" : "@3xl/bar:left-1/2 @3xl/bar:-translate-x-1/2"}`}
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}

export function MenuItem(props: Tool & { detail?: string; danger?: boolean; className?: string }) {
  return (
    <button
      type="button"
      aria-pressed={props.pressed}
      onClick={props.onClick}
      className={`flex min-h-12 w-full items-center gap-3.5 rounded-lg px-3 py-2 text-left text-[0.9375rem] hover:bg-white/10 ${props.danger ? "text-[#f6aea9]" : ""} ${props.className ?? ""}`}
    >
      <CallIcon name={props.icon} size={22} />
      <span className="min-w-0 flex-1">
        {props.label}
        {props.detail ? <span className="block text-sm text-[#bdc1c6]">{props.detail}</span> : null}
      </span>
      {props.badge ? (
        <span className="rounded-full bg-[#8ab4f8] px-2 text-sm font-semibold text-[#10243f]">
          {props.badge}
          <span className="sr-only"> new</span>
        </span>
      ) : props.pressed ? (
        <span className="text-sm text-[#8ab4f8]">On</span>
      ) : null}
    </button>
  );
}
