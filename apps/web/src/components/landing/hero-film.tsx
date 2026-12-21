"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { At, Hand, Icon, Ink, Pointer, RollingNumber, Tile, type Person } from "./film-parts";
import {
  along,
  chapterAt,
  clamp,
  ease,
  easeOutBack,
  easeOutCubic,
  galleryLayout,
  mixRect,
  progress,
  stripLayout,
  window4,
  type Rect,
} from "./timeline";
import { useFilmClock } from "./use-film-clock";

/* The home page film: a scripted, 22 second story of a real Connect lesson, drawn live from
   code instead of a video file. Times are in seconds. */

export const FILM_DURATION = 22;
const STILL_AT = 11.95;

export const chapters = [
  { label: "Start a call", at: 0 },
  { label: "Let someone in", at: 1.5 },
  { label: "Work it out together", at: 4.2 },
  { label: "Share and mark up", at: 12.6 },
] as const;

const people: Person[] = [
  { name: "Ms Bello", initials: "MB", color: "#6b9bff" },
  { name: "Sam", initials: "S", color: "#4cc38a" },
  { name: "Grace", initials: "G", color: "#f0a848" },
  { name: "Leo", initials: "L", color: "#d29bf5" },
  { name: "Ada", initials: "A", color: "#f2726a" },
];

/** Seat of each person in the five-person gallery and in the strip. */
const SLOTS = [0, 1, 3, 4, 2];

const STAGE: Rect = { x: 16, y: 52, w: 928, h: 476 };
const BOARD: Rect = { x: 16, y: 52, w: 780, h: 476 };
const STRIP: Rect = { x: 808, y: 52, w: 136, h: 476 };

const BUTTONS = ["mic", "cam", "share", "board", "hand", "leave"] as const;
const buttonRect = (i: number): Rect => ({ x: 328 + i * 52, y: 544, w: 44, h: 40 });
const center = (r: Rect) => [r.x + r.w / 2, r.y + r.h / 2] as const;

const ADMIT: Rect = { x: 862, y: 92, w: 66, h: 28 };

function Frame({ t }: { t: number }) {
  // Lobby: Ada knocks, the host admits her.
  const toast = window4(t, 1.6, 2.0, 3.05, 3.35);
  const admitted = t >= 3.05;

  // Stage modes: gallery, then whiteboard (5.2s), then shared screen (13.5s), then gallery (18.8s).
  const toBoard = ease(t, 5.3, 6.0);
  const back = ease(t, 18.8, 19.6);
  const toShare = ease(t, 13.5, 14.2);

  const n = admitted ? 5 : 4;
  const gallery4 = galleryLayout(4, STAGE, 10);
  const gallery5 = galleryLayout(5, STAGE, 10);
  const strip = stripLayout(5, STRIP, 8);
  const relayout = ease(t, 3.05, 3.55);

  const tiles = people.slice(0, n).map((person, i) => {
    // Ada takes the free top-right seat, so nobody crosses anybody when she joins.
    const slot = SLOTS[i]!;
    const g = i < 4 ? mixRect(gallery4[i]!, gallery5[slot]!, relayout) : gallery5[slot]!;
    // Tiles slide to the strip together while the board opens out of its button.
    const toStrip = clamp(ease(t, 5.2, 5.9) - back);
    const r = mixRect(g, strip[slot]!, toStrip);
    const appear =
      i < 4
        ? ease(t, 0.15 + i * 0.15, 0.75 + i * 0.15, easeOutBack)
        : ease(t, 3.45, 4.0, easeOutBack);
    const speaking =
      (i === 0 && ((t > 0.9 && t < 4) || (t > 6 && t < 9.6) || (t > 13.6 && t < 14.8))) ||
      (i === 1 && t > 10 && t < 12) ||
      (i === 3 && t > 15.1 && t < 17.2);
    return { person, r, appear, speaking, hand: i === 3 && t > 12.2 && t < 15.1 };
  });

  // The board grows out of its button (origin-aware), and later gives way to the shared screen.
  const boardBtn = buttonRect(3);
  const boardOpen = clamp(toBoard - back);
  const boardRect = mixRect(boardBtn, BOARD, boardOpen);
  const boardContent = clamp(progress(t, 5.8, 6.2) - toShare);

  // Host pointer path.
  const [mx, my] = along(t, [
    [1.8, 520, 470],
    [2.75, ADMIT.x + 30, ADMIT.y + 14],
    [4.3, ADMIT.x + 30, ADMIT.y + 14],
    [5.0, center(boardBtn)[0], center(boardBtn)[1]],
    [5.4, center(boardBtn)[0], center(boardBtn)[1]],
    [6.1, 70, 160],
    [9.95, 230, 320],
    [10.6, 700, 440],
    [12.7, 700, 440],
    [13.3, center(buttonRect(2))[0], center(buttonRect(2))[1]],
    [17.6, center(buttonRect(2))[0], center(buttonRect(2))[1]],
    [18.4, 446, 74],
    [19.6, 600, 470],
  ]);
  const hostPointerOn = window4(t, 1.7, 1.9, 19.6, 20);
  const pressing =
    (t > 2.85 && t < 3.02) ||
    (t > 5.05 && t < 5.2) ||
    (t > 13.35 && t < 13.5) ||
    (t > 18.5 && t < 18.65);
  const hostWriting = t > 6.1 && t < 9.95;

  // Sam circles the answer.
  const samOn = window4(t, 9.8, 10.0, 12.0, 12.3);
  const [sx, sy] = along(t, [
    [9.8, 560, 420],
    [10.2, 222, 284],
  ]);
  const circleP = progress(t, 10.2, 11.0);
  const circleAngle = circleP * Math.PI * 2;
  const samX = circleP > 0 && circleP < 1 ? 140 + Math.cos(circleAngle) * 82 : sx;
  const samY = circleP > 0 && circleP < 1 ? 284 + Math.sin(circleAngle) * 42 : sy;

  // Shared screen: a graph of y = 2x + 3; Leo marks the intercept.
  const share = clamp(toShare - ease(t, 18.65, 18.95));
  const leoOn = window4(t, 15.0, 15.2, 17.6, 17.9);
  const arrowP = progress(t, 15.4, 16.0);
  const [lx, ly] = along(t, [
    [15.0, 640, 430],
    [15.4, 300, 312],
    [16.0, 196, 352],
  ]);

  const fade = progress(t, 21.3, 22);
  const presentingBar = window4(t, 13.5, 13.9, 18.5, 18.8);

  return (
    <div
      style={{
        position: "relative",
        width: 960,
        height: 600,
        background: "#111317",
        color: "#e8eaed",
      }}
    >
      {/* Top bar */}
      <div
        style={{
          position: "absolute",
          inset: "0 0 auto 0",
          height: 44,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 18px",
          fontSize: 14,
        }}
      >
        <span style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <strong style={{ fontWeight: 600 }}>Year 8 Maths</strong>
          <span style={{ color: "#a4aab4", fontVariantNumeric: "tabular-nums" }}>09:41</span>
        </span>
        <span style={{ display: "flex", gap: 6, alignItems: "center", color: "#c4c8cf" }}>
          <Icon name="people" size={18} />
          <RollingNumber from={4} to={5} p={ease(t, 3.05, 3.4, easeOutCubic)} />
        </span>
      </div>

      {/* Whiteboard */}
      {boardOpen > 0 ? (
        <At
          r={boardRect}
          style={{
            background: "#fbfaf7",
            borderRadius: 12,
            overflow: "hidden",
            opacity: clamp(boardOpen * 3) * (1 - toShare),
          }}
        >
          <div style={{ position: "absolute", inset: 0, opacity: boardContent }}>
            <div
              style={{
                position: "absolute",
                top: 12,
                left: "50%",
                transform: "translateX(-50%)",
                display: "flex",
                gap: 6,
                padding: "6px 8px",
                background: "#fff",
                borderRadius: 8,
                boxShadow: "0 1px 3px rgba(0,0,0,.12), 0 0 0 1px #e4e7eb",
                color: "#3d434d",
              }}
            >
              {["#1b1d21", "#1d5bd6", "#c8302a", "#1e7f4f"].map((c) => (
                <span
                  key={c}
                  style={{
                    width: 16,
                    height: 16,
                    borderRadius: 8,
                    background: c,
                    display: "block",
                  }}
                />
              ))}
              <span style={{ width: 1, background: "#e4e7eb", margin: "0 4px" }} />
              <Icon name="pen" size={16} />
            </div>
            <span
              style={{
                position: "absolute",
                right: 14,
                bottom: 10,
                fontSize: 12,
                color: "#5f6672",
              }}
            >
              Saved
            </span>
            <Hand
              text="2x + 3 = 11"
              x={56}
              y={96}
              p={progress(t, 6.2, 7.3)}
              pen={hostWriting ? { color: "#6b9bff", label: "Ms Bello" } : undefined}
            />
            <Hand
              text="take 3 from both sides"
              x={262}
              y={186}
              size={24}
              color="#c8302a"
              p={progress(t, 8.35, 9.0)}
              pen={hostWriting ? { color: "#6b9bff", label: "Ms Bello" } : undefined}
            />
            <Hand
              text="2x = 8"
              x={56}
              y={176}
              p={progress(t, 7.6, 8.25)}
              pen={hostWriting ? { color: "#6b9bff", label: "Ms Bello" } : undefined}
            />
            <Hand
              text="x = 4"
              x={84}
              y={262}
              color="#1d5bd6"
              p={progress(t, 9.1, 9.6)}
              pen={hostWriting ? { color: "#6b9bff", label: "Ms Bello" } : undefined}
            />
            <svg width={780} height={476} style={{ position: "absolute", inset: 0 }}>
              <Ink
                d="M254 198 C 238 197, 222 198, 196 200"
                p={progress(t, 8.2, 8.4)}
                color="#c8302a"
                width={3}
              />
              <Ink
                d="M78 312 C 120 318, 170 316, 214 309"
                p={progress(t, 9.6, 9.9)}
                color="#1d5bd6"
              />
              <Ink d="M222 284 A 82 42 0 1 1 221.9 283.6" p={circleP} color="#1e7f4f" width={3.5} />
            </svg>
            <div
              style={{
                position: "absolute",
                left: 360,
                top: 270,
                opacity: ease(t, 11.05, 11.3),
                transform: `scale(${0.9 + 0.1 * ease(t, 11.05, 11.4, easeOutBack)})`,
                transformOrigin: "0 50%",
                border: "2.5px solid #1e7f4f",
                borderRadius: 10,
                padding: "10px 16px",
                fontFamily: "var(--font-hand)",
                fontSize: 26,
                color: "#1e7f4f",
                background: "#fbfaf7",
              }}
            >
              check: 2(4) + 3 = 11 ✓
            </div>
          </div>
        </At>
      ) : null}

      {/* Shared screen */}
      {share > 0 ? (
        <At
          r={BOARD}
          style={{
            opacity: share,
            transform: `scale(${0.97 + 0.03 * share})`,
            background: "#0b0d10",
            borderRadius: 12,
            overflow: "hidden",
            boxShadow: "inset 0 0 0 2px #4cc38a",
          }}
        >
          <div
            style={{
              position: "absolute",
              inset: "22px 22px 22px 22px",
              background: "#fff",
              borderRadius: 6,
              color: "#14171c",
            }}
          >
            <div style={{ padding: "18px 24px 0", fontSize: 22, fontWeight: 600 }}>
              Graph of <span style={{ fontStyle: "italic" }}>y = 2x + 3</span>
            </div>
            <svg width={692} height={360} style={{ position: "absolute", left: 24, top: 60 }}>
              {Array.from({ length: 9 }, (_, i) => (
                <line
                  key={`v${i}`}
                  x1={60 + i * 70}
                  y1={10}
                  x2={60 + i * 70}
                  y2={330}
                  stroke="#eef0f3"
                />
              ))}
              {Array.from({ length: 5 }, (_, i) => (
                <line
                  key={`h${i}`}
                  x1={60}
                  y1={10 + i * 80}
                  x2={620}
                  y2={10 + i * 80}
                  stroke="#eef0f3"
                />
              ))}
              <line x1={60} y1={330} x2={620} y2={330} stroke="#5f6672" strokeWidth={1.5} />
              <line x1={130} y1={10} x2={130} y2={340} stroke="#5f6672" strokeWidth={1.5} />
              <Ink d="M60 318 L 600 30" p={progress(t, 14.0, 14.8)} color="#1d5bd6" width={3} />
              <circle cx={130} cy={281} r={5} fill="#1d5bd6" opacity={progress(t, 14.6, 14.8)} />
            </svg>
          </div>
          <svg width={780} height={476} style={{ position: "absolute", inset: 0 }}>
            <Ink d="M300 312 C 260 316, 230 335, 196 352" p={arrowP} color="#d29bf5" width={5} />
            <Ink
              d="M206 338 L 194 353 L 213 358"
              p={progress(t, 15.95, 16.1)}
              color="#d29bf5"
              width={5}
            />
          </svg>
          <Hand
            text="starts at 3!"
            x={312}
            y={290}
            size={34}
            color="#b45fe0"
            p={progress(t, 16.1, 16.9)}
            pen={leoOn > 0 ? { color: "#d29bf5", label: "Leo" } : undefined}
          />
          {leoOn > 0 && arrowP < 1 ? (
            <Pointer x={lx} y={ly} color="#d29bf5" label="Leo" opacity={leoOn} />
          ) : null}
        </At>
      ) : null}

      {/* "You are presenting" banner */}
      {presentingBar > 0 ? (
        <div
          style={{
            position: "absolute",
            left: BOARD.x + BOARD.w / 2,
            top: 60,
            transform: `translate(-50%, ${(1 - presentingBar) * -12}px)`,
            opacity: presentingBar,
            background: "#17301f",
            color: "#bfeccf",
            fontSize: 13,
            borderRadius: 8,
            padding: "5px 6px 5px 12px",
            display: "flex",
            gap: 10,
            alignItems: "center",
            zIndex: 5,
          }}
        >
          You are presenting
          <span
            style={{
              background: "#c8302a",
              color: "#fff",
              borderRadius: 6,
              padding: "2px 8px",
              fontWeight: 600,
              transform: t > 18.5 && t < 18.65 ? "scale(0.94)" : undefined,
            }}
          >
            Stop
          </span>
        </div>
      ) : null}

      {tiles.map((tile) => (
        <Tile key={tile.person.name} {...tile} />
      ))}

      {/* Lobby notice */}
      {toast > 0 ? (
        <div
          style={{
            position: "absolute",
            left: 616,
            top: 62,
            width: 318,
            transform: `translateY(${(1 - toast) * -14}px)`,
            opacity: toast,
            background: "#2a2f37",
            borderRadius: 10,
            padding: "12px 12px 12px 14px",
            boxShadow: "0 10px 30px rgba(0,0,0,.45)",
            zIndex: 20,
            fontSize: 14,
          }}
        >
          <div style={{ fontWeight: 600 }}>Ada is waiting in the lobby</div>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 6 }}>
            <span style={{ padding: "5px 10px", color: "#c4c8cf" }}>Deny</span>
            <span
              style={{
                padding: "5px 12px",
                background: "#6b9bff",
                color: "#0b1a33",
                borderRadius: 6,
                fontWeight: 600,
                transform: t > 2.85 && t < 3.02 ? "scale(0.94)" : undefined,
              }}
            >
              Admit
            </span>
          </div>
        </div>
      ) : null}

      {/* Control bar */}
      {BUTTONS.map((name, i) => {
        const r = buttonRect(i);
        const active =
          (name === "board" && boardOpen > 0.5 && toShare < 0.5) ||
          (name === "share" && share > 0.5);
        const pressed =
          (name === "board" && t > 5.05 && t < 5.2) || (name === "share" && t > 13.35 && t < 13.5);
        return (
          <At
            key={name}
            r={r}
            style={{
              borderRadius: 10,
              display: "grid",
              placeItems: "center",
              background: name === "leave" ? "#c8302a" : active ? "#6b9bff" : "#2a2f37",
              color: name === "leave" ? "#fff" : active ? "#0b1a33" : "#e8eaed",
              transform: pressed ? "scale(0.9)" : undefined,
              transition: "background 160ms, transform 90ms",
            }}
          >
            <Icon name={name} />
          </At>
        );
      })}

      {samOn > 0 ? (
        <Pointer
          x={samX + BOARD.x}
          y={samY + BOARD.y}
          color="#4cc38a"
          label="Sam"
          opacity={samOn}
        />
      ) : null}
      {hostPointerOn > 0 && !hostWriting ? (
        <Pointer x={mx} y={my} pressed={pressing} opacity={hostPointerOn} />
      ) : null}

      {/* Loop: fade to the room's colour, then the call starts again. */}
      <div
        style={{ position: "absolute", inset: 0, background: "#111317", opacity: fade, zIndex: 40 }}
      />
    </div>
  );
}

/** Scales the 960 x 600 film to its container, like a video. */
function useScale() {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setScale((entry?.contentRect.width ?? 960) / 960));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, scale };
}

export function HeroFilm({ className }: { className?: string }) {
  const { ref, scale } = useScale();
  const { t, paused, seek, toggle } = useFilmClock(ref, FILM_DURATION, STILL_AT);
  const current = chapterAt(
    t,
    chapters.map((c) => c.at),
  );

  return (
    <figure className={cn("min-w-0", className)} aria-labelledby="film-caption">
      <div
        ref={ref}
        data-film
        className="relative aspect-[8/5] w-full overflow-hidden rounded-xl bg-[#111317] shadow-[0_30px_80px_-30px_rgba(10,20,40,.55)] ring-1 ring-black/10 dark:ring-white/10"
      >
        <div
          aria-hidden="true"
          style={{
            width: 960,
            height: 600,
            transform: `scale(${scale})`,
            transformOrigin: "0 0",
            visibility: scale ? "visible" : "hidden",
          }}
        >
          <Frame t={t} />
        </div>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={toggle}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-md border border-border-strong text-text hover:bg-surface"
          aria-label={paused ? "Play the film" : "Pause the film"}
        >
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="currentColor">
            {paused ? (
              <path d="M3 1.5v11l9-5.5z" />
            ) : (
              <path d="M2.5 1.5h3v11h-3zM8.5 1.5h3v11h-3z" />
            )}
          </svg>
        </button>
        <ol className="grid min-w-0 flex-1 grid-cols-4 gap-1.5">
          {chapters.map((c, i) => {
            const end = chapters[i + 1]?.at ?? FILM_DURATION;
            const fill = i < current ? 1 : i === current ? progress(t, c.at, end) : 0;
            return (
              <li key={c.label} className="min-w-0">
                <button
                  type="button"
                  onClick={() => seek(c.at + 0.01)}
                  aria-current={i === current ? "step" : undefined}
                  className="group block w-full rounded-md px-1 pt-1 pb-1.5 text-left"
                >
                  <span className="block h-1 overflow-hidden rounded-full bg-border-subtle">
                    <span
                      className="block h-full origin-left rounded-full bg-accent"
                      style={{ transform: `scaleX(${fill})` }}
                    />
                  </span>
                  <span
                    className={cn(
                      "mt-1.5 hidden truncate text-sm sm:block",
                      i === current ? "text-text" : "text-muted group-hover:text-text-2",
                    )}
                  >
                    {c.label}
                  </span>
                  <span className="sr-only sm:hidden">{c.label}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
      <p className="mt-1 text-sm text-text sm:hidden" aria-hidden="true">
        {chapters[current]?.label}
      </p>
      <figcaption id="film-caption" className="mt-2 text-sm text-muted">
        A Connect lesson, drawn live from code with sample people: a student is let in from the
        lobby, the class solves 2x + 3 = 11 on a shared whiteboard, then a shared graph gets marked
        up.
      </figcaption>
    </figure>
  );
}
