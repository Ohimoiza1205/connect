"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { clamp, type Rect } from "./timeline";

/** Positions a child at a rectangle in the film's 960 x 600 coordinate space. */
export function At({
  r,
  style,
  className,
  children,
}: {
  r: Rect;
  style?: CSSProperties;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div
      className={className}
      style={{ position: "absolute", left: r.x, top: r.y, width: r.w, height: r.h, ...style }}
    >
      {children}
    </div>
  );
}

export type Person = { name: string; initials: string; color: string };

/** A participant tile with the camera off: initials, name, and a ring while speaking. */
export function Tile({
  person,
  r,
  appear,
  speaking,
  hand,
}: {
  person: Person;
  r: Rect;
  appear: number;
  speaking: boolean;
  hand?: boolean;
}) {
  const size = Math.min(r.w, r.h) * 0.4;
  const compact = r.w < 200;
  return (
    <At
      r={r}
      style={{
        opacity: clamp(appear * 1.4),
        transform: `scale(${0.86 + 0.14 * appear})`,
        borderRadius: compact ? 8 : 12,
        background: "#22262d",
        boxShadow: speaking ? `inset 0 0 0 2px ${person.color}` : "inset 0 0 0 1px #2c3139",
        transition: "box-shadow 160ms",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "46%",
          width: size,
          height: size,
          marginLeft: -size / 2,
          marginTop: -size / 2,
          borderRadius: "50%",
          background: person.color,
          color: "#0b0d10",
          display: "grid",
          placeItems: "center",
          fontWeight: 600,
          fontSize: size * 0.38,
        }}
      >
        {person.initials}
      </div>
      <div
        style={{
          position: "absolute",
          left: compact ? 6 : 10,
          bottom: compact ? 5 : 9,
          display: "flex",
          alignItems: "center",
          gap: 6,
          fontSize: compact ? 11 : 14,
          color: "#e8eaed",
          background: "rgba(17,19,23,0.72)",
          borderRadius: 6,
          padding: compact ? "1px 6px" : "3px 8px",
        }}
      >
        {speaking ? (
          <span style={{ display: "inline-flex", gap: 2, alignItems: "flex-end", height: 11 }}>
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="speak-bar"
                style={{
                  width: 3,
                  height: 11,
                  borderRadius: 2,
                  background: person.color,
                  animationDelay: `${i * 140}ms`,
                }}
              />
            ))}
          </span>
        ) : null}
        {person.name}
      </div>
      {hand ? (
        <div
          style={{
            position: "absolute",
            right: 8,
            top: 8,
            background: "#f0a848",
            color: "#1b1406",
            borderRadius: 6,
            fontSize: 11,
            fontWeight: 600,
            padding: "2px 6px",
          }}
        >
          Hand raised
        </div>
      ) : null}
    </At>
  );
}

/** A mouse pointer with an optional name tag (other people's pointers on a board). */
export function Pointer({
  x,
  y,
  color = "#ffffff",
  label,
  pressed = false,
  opacity = 1,
}: {
  x: number;
  y: number;
  color?: string;
  label?: string;
  pressed?: boolean;
  opacity?: number;
}) {
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        opacity,
        transform: `scale(${pressed ? 0.86 : 1})`,
        transformOrigin: "0 0",
        transition: "transform 90ms",
        pointerEvents: "none",
        zIndex: 30,
      }}
    >
      <svg width="22" height="26" viewBox="0 0 22 26" style={{ display: "block" }}>
        <path
          d="M2 2 L2 21 L7.2 16.4 L10.6 24 L14 22.5 L10.7 15 L18 15 Z"
          fill={color}
          stroke="#0b0d10"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </svg>
      {label ? (
        <span
          style={{
            position: "absolute",
            left: 16,
            top: 22,
            background: color,
            color: "#0b0d10",
            fontSize: 12,
            fontWeight: 600,
            borderRadius: 6,
            padding: "2px 7px",
            whiteSpace: "nowrap",
          }}
        >
          {label}
        </span>
      ) : null}
    </div>
  );
}

/**
 * Handwriting that appears left to right as `p` goes from 0 to 1, with the writer's pointer at
 * the pen tip. The text is measured after the handwriting font loads, so the pen sits exactly
 * on the last letter written.
 */
export function Hand({
  text,
  x,
  y,
  p,
  size = 40,
  color = "#1b1d21",
  pen,
}: {
  text: string;
  x: number;
  y: number;
  p: number;
  size?: number;
  color?: string;
  pen?: { color: string; label: string };
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [w, setW] = useState(text.length * size * 0.5);
  useLayoutEffect(() => {
    const measure = () => {
      if (ref.current) setW(ref.current.offsetWidth);
    };
    measure();
    void document.fonts?.ready.then(measure);
  }, [text, size]);
  const shown = clamp(p);
  const writing = shown > 0 && shown < 1;
  return (
    <>
      <span
        ref={ref}
        style={{
          position: "absolute",
          left: x,
          top: y,
          fontFamily: "var(--font-hand)",
          fontSize: size,
          lineHeight: 1,
          color,
          whiteSpace: "nowrap",
          clipPath: `inset(-20% ${(1 - shown) * 100}% -30% -5%)`,
        }}
      >
        {text}
      </span>
      {pen && writing ? (
        <Pointer x={x + w * shown - 2} y={y + size * 0.55} color={pen.color} label={pen.label} />
      ) : null}
    </>
  );
}

/** An SVG stroke that draws itself as `p` goes from 0 to 1. */
export function Ink({
  d,
  p,
  color,
  width = 4,
  length = 1000,
}: {
  d: string;
  p: number;
  color: string;
  width?: number;
  length?: number;
}) {
  return (
    <path
      d={d}
      fill="none"
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      pathLength={length}
      strokeDasharray={length}
      strokeDashoffset={length * (1 - clamp(p))}
      style={{ opacity: p > 0 ? 1 : 0 }}
    />
  );
}

/** Digits that roll to a new value instead of swapping. */
export function RollingNumber({ from, to, p }: { from: number; to: number; p: number }) {
  return (
    <span
      style={{
        display: "inline-block",
        height: "1.2em",
        overflow: "hidden",
        verticalAlign: "bottom",
        fontVariantNumeric: "tabular-nums",
      }}
    >
      <span
        style={{
          display: "flex",
          flexDirection: "column",
          transform: `translateY(${-clamp(p) * 1.2}em)`,
        }}
      >
        <span style={{ height: "1.2em", lineHeight: "1.2em" }}>{from}</span>
        <span style={{ height: "1.2em", lineHeight: "1.2em" }}>{to}</span>
      </span>
    </span>
  );
}

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {icons[name]}
    </svg>
  );
}

type IconName = "mic" | "cam" | "share" | "board" | "hand" | "leave" | "people" | "pen";

const icons: Record<IconName, ReactNode> = {
  mic: (
    <>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </>
  ),
  cam: (
    <>
      <rect x="3" y="6" width="13" height="12" rx="2" />
      <path d="m16 10 5-3v10l-5-3" />
    </>
  ),
  share: (
    <>
      <rect x="3" y="4" width="18" height="13" rx="2" />
      <path d="M12 14V8m-3 3 3-3 3 3M8 21h8" />
    </>
  ),
  board: (
    <>
      <path d="M4 20h4L19 9l-4-4L4 16z" />
      <path d="m13.5 6.5 4 4" />
    </>
  ),
  hand: (
    <path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11m0-6.5a1.5 1.5 0 0 1 3 0V11m0-5a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-7 7h-.5A6.5 6.5 0 0 1 5 16.3l-1.6-3.4a1.5 1.5 0 0 1 2.6-1.4L8 14" />
  ),
  leave: (
    <path d="M3 14.5c5.3-4.6 12.7-4.6 18 0l-2.3 2.3-3.4-1.4v-2.6a12 12 0 0 0-6.6 0v2.6l-3.4 1.4z" />
  ),
  people: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6" />
    </>
  ),
  pen: <path d="M4 20h4L19 9l-4-4L4 16z" />,
};
