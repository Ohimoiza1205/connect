"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { cn } from "@/lib/cn";
import { usePrefersReducedMotion } from "./use-film-clock";

/*
  The 404 page. The Connect mark is a ring with a dot stepping into its gap (D-014). Here the
  dot has fallen out and hangs from the ring on a cable. Drag it back into the gap to reconnect.
  The cable is a small Verlet rope: points with inertia and gravity, pulled back to a fixed
  length between neighbours a few times per frame.
*/

const SEGMENTS = 18;
const GRAVITY = 2600; // px per second squared
const DAMPING = 0.985;

type P = { x: number; y: number; px: number; py: number };

/** Ring geometry in the mark's own 64-unit space (see components/brand/logo.tsx). */
const TIP = { x: 47.32, y: 44.86 }; // lower end of the ring, where the cable is tied
const GAP = { x: 50, y: 32 }; // where the dot belongs
const VIEW = { x: 6, y: 6, size: 52 }; // the crop used to draw the ring

export function LostConnection() {
  const stage = useRef<HTMLDivElement>(null);
  const ring = useRef<SVGSVGElement>(null);
  const rope = useRef<SVGPathElement>(null);
  const dot = useRef<HTMLButtonElement>(null);
  const reduced = usePrefersReducedMotion();

  const [connected, setConnected] = useState(false);
  const [grabbing, setGrabbing] = useState(false);

  const sim = useRef({
    pts: [] as P[],
    anchor: { x: 0, y: 0 },
    target: { x: 0, y: 0 },
    unit: 1, // px per mark unit
    rest: 10,
    drag: null as null | { x: number; y: number },
    auto: null as null | { from: { x: number; y: number }; t: number },
    connected: false,
    done: 0,
  });

  /** Maps the ring's position on screen into stage pixels. */
  const measure = useCallback(() => {
    const s = stage.current?.getBoundingClientRect();
    const r = ring.current?.getBoundingClientRect();
    if (!s || !r) return;
    const unit = r.width / VIEW.size;
    const toStage = (u: { x: number; y: number }) => ({
      x: r.left - s.left + (u.x - VIEW.x) * unit,
      y: r.top - s.top + (u.y - VIEW.y) * unit,
    });
    const st = sim.current;
    const anchor = toStage(TIP);
    const first = st.pts.length === 0 || Math.abs(st.unit - unit) > 0.5;
    st.anchor = anchor;
    st.target = toStage(GAP);
    st.unit = unit;
    // The cable hangs about two ring heights below the ring.
    st.rest = (unit * 62) / SEGMENTS;
    if (first) {
      st.pts = Array.from({ length: SEGMENTS + 1 }, (_, i) => {
        // Start with a gentle swing to the right so the page opens with a little life.
        const x = anchor.x + i * st.rest * 0.35;
        const y = anchor.y + i * st.rest * 0.92;
        return { x, y, px: x - 2.5, py: y };
      });
    }
  }, []);

  const finish = useCallback(() => {
    const st = sim.current;
    if (st.connected) return;
    st.connected = true;
    st.drag = null;
    st.auto = null;
    setGrabbing(false);
    setConnected(true);
  }, []);

  /** Draws the cable and moves the dot to the cable's end. */
  const draw = useCallback(() => {
    const st = sim.current;
    const last = st.pts[st.pts.length - 1];
    if (!last || !rope.current || !dot.current) return;
    let d = `M${st.pts[0]!.x.toFixed(1)} ${st.pts[0]!.y.toFixed(1)}`;
    for (let i = 1; i < st.pts.length - 1; i++) {
      const a = st.pts[i]!;
      const b = st.pts[i + 1]!;
      d += ` Q${a.x.toFixed(1)} ${a.y.toFixed(1)} ${((a.x + b.x) / 2).toFixed(1)} ${((a.y + b.y) / 2).toFixed(1)}`;
    }
    d += ` L${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
    rope.current.setAttribute("d", d);
    rope.current.style.opacity = String(1 - st.done);
    const size = st.unit * 11;
    dot.current.style.width = `${size}px`;
    dot.current.style.height = `${size}px`;
    dot.current.style.transform = `translate(${last.x - size / 2}px, ${last.y - size / 2}px)`;
  }, []);

  const step = useCallback(
    (dt: number) => {
      const st = sim.current;
      const pts = st.pts;
      if (pts.length === 0) return;
      const last = pts[pts.length - 1]!;

      if (st.connected) {
        // Ease the dot into the gap and reel the cable in.
        st.done = Math.min(1, st.done + dt * 3);
        const k = 1 - (1 - st.done) ** 3;
        for (let i = 0; i < pts.length; i++) {
          const p = pts[i]!;
          const f = i / (pts.length - 1);
          const tx = st.anchor.x + (st.target.x - st.anchor.x) * f;
          const ty = st.anchor.y + (st.target.y - st.anchor.y) * f;
          p.x += (tx - p.x) * k;
          p.y += (ty - p.y) * k;
          p.px = p.x;
          p.py = p.y;
        }
        return;
      }

      // Inertia and gravity, plus a faint breeze so the cable is never perfectly still.
      const now = performance.now() / 1000;
      for (let i = 1; i < pts.length; i++) {
        const p = pts[i]!;
        const vx = (p.x - p.px) * DAMPING;
        const vy = (p.y - p.py) * DAMPING;
        p.px = p.x;
        p.py = p.y;
        p.x += vx + Math.sin(now * 1.3 + i * 0.4) * 0.04 * (i / pts.length);
        p.y += vy + GRAVITY * dt * dt;
      }

      // The dot follows the pointer, or glides to the gap when asked by keyboard.
      if (st.auto) {
        st.auto.t = Math.min(1, st.auto.t + dt / 0.9);
        const e = st.auto.t < 0.5 ? 2 * st.auto.t ** 2 : 1 - (-2 * st.auto.t + 2) ** 2 / 2;
        last.x = st.auto.from.x + (st.target.x - st.auto.from.x) * e;
        last.y =
          st.auto.from.y +
          (st.target.y - st.auto.from.y) * e -
          Math.sin(e * Math.PI) * st.unit * 18;
        if (st.auto.t >= 1) finish();
      } else if (st.drag) {
        last.x = st.drag.x;
        last.y = st.drag.y;
      }

      // Keep neighbours at the cable's length.
      const pinnedEnd = !!(st.drag || st.auto);
      for (let k = 0; k < 14; k++) {
        pts[0]!.x = st.anchor.x;
        pts[0]!.y = st.anchor.y;
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i]!;
          const b = pts[i + 1]!;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy) || 0.0001;
          const diff = (dist - st.rest) / dist;
          const aFixed = i === 0;
          const bFixed = pinnedEnd && i + 1 === pts.length - 1;
          if (aFixed && bFixed) continue;
          const wa = aFixed ? 0 : bFixed ? 1 : 0.5;
          const wb = bFixed ? 0 : aFixed ? 1 : 0.5;
          a.x += dx * diff * wa;
          a.y += dy * diff * wa;
          b.x -= dx * diff * wb;
          b.y -= dy * diff * wb;
        }
      }

      // Close enough to the gap: it clicks in.
      if (st.drag && Math.hypot(last.x - st.target.x, last.y - st.target.y) < st.unit * 7) finish();
    },
    [finish],
  );

  useEffect(() => {
    measure();
    draw();
    const ro = new ResizeObserver(() => {
      measure();
      draw();
    });
    if (stage.current) ro.observe(stage.current);
    void document.fonts?.ready.then(() => {
      measure();
      draw();
    });

    let raf = 0;
    let lastTime = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(1 / 30, (now - lastTime) / 1000);
      lastTime = now;
      // Smaller steps keep the rope stable on slow frames.
      step(dt / 2);
      step(dt / 2);
      draw();
      raf = requestAnimationFrame(loop);
    };
    if (!reduced) raf = requestAnimationFrame(loop);
    else {
      // Reduced motion: let the cable settle once, then hold still.
      for (let i = 0; i < 240; i++) step(1 / 120);
      draw();
    }
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [measure, draw, step, reduced]);

  function toStage(e: { clientX: number; clientY: number }) {
    const s = stage.current!.getBoundingClientRect();
    return { x: e.clientX - s.left, y: e.clientY - s.top };
  }

  function onPointerDown(e: ReactPointerEvent<HTMLButtonElement>) {
    if (sim.current.connected) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    sim.current.drag = toStage(e);
    setGrabbing(true);
  }
  function onPointerMove(e: ReactPointerEvent<HTMLButtonElement>) {
    if (!sim.current.drag) return;
    sim.current.drag = toStage(e);
    if (reduced) {
      step(1 / 60);
      draw();
    }
  }
  function onPointerUp() {
    sim.current.drag = null;
    setGrabbing(false);
  }

  /** Keyboard and the "Reconnect for me" button: the dot flies home by itself. */
  function reconnect() {
    const st = sim.current;
    if (st.connected) return;
    if (reduced) {
      finish();
      for (let i = 0; i < 60; i++) step(1 / 60);
      draw();
      return;
    }
    const last = st.pts[st.pts.length - 1];
    if (last) st.auto = { from: { x: last.x, y: last.y }, t: 0 };
  }

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      reconnect();
    }
  }

  // Move focus to the way home once reconnected, so keyboard users land somewhere useful.
  const home = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    if (connected) home.current?.focus({ preventScroll: true });
  }, [connected]);

  return (
    <div className="dark flex min-h-dvh flex-col bg-[#0b0d12] text-[#eef0f4]">
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-5">
        <Link
          href="/"
          className="flex items-center gap-2 rounded-md text-lg font-semibold tracking-tight"
        >
          <svg viewBox="0 0 64 64" className="h-7 w-7 text-[#6b9bff]" aria-hidden="true">
            <path
              d="M47.32 19.14 A20 20 0 1 0 47.32 44.86"
              fill="none"
              stroke="currentColor"
              strokeWidth="9"
              strokeLinecap="round"
            />
            <circle cx="50" cy="32" r="5.5" fill="currentColor" />
          </svg>
          connect
        </Link>
        <nav aria-label="Main" className="flex gap-1 text-sm">
          <Link href="/help" className="rounded-md px-3 py-2 text-[#c4c8cf] hover:text-white">
            Help
          </Link>
          <Link href="/status" className="rounded-md px-3 py-2 text-[#c4c8cf] hover:text-white">
            Status
          </Link>
        </nav>
      </header>

      <main id="main" className="flex flex-1 flex-col">
        <div
          ref={stage}
          className="relative mx-auto flex w-full max-w-6xl flex-1 flex-col px-5 pt-6 pb-16"
        >
          {/* 4, ring, 4. The digits are text; the ring is the Connect mark without its dot. */}
          <div
            aria-hidden="true"
            className="flex items-center justify-center gap-[0.07em] font-semibold tracking-[-0.06em] select-none"
            style={{ fontSize: "clamp(7rem, 27vw, 19rem)", lineHeight: 0.8 }}
          >
            <span>4</span>
            <svg
              ref={ring}
              viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.size} ${VIEW.size}`}
              className={cn(
                "h-[0.76em] w-[0.76em] transition-colors duration-500",
                connected ? "text-[#6b9bff]" : "text-[#eef0f4]",
              )}
              style={{
                transform: connected ? "rotate(-360deg)" : "none",
                transition: reduced
                  ? undefined
                  : "transform 900ms cubic-bezier(0.2, 0, 0, 1) 250ms, color 400ms",
              }}
            >
              <path
                d="M47.32 19.14 A20 20 0 1 0 47.32 44.86"
                fill="none"
                stroke="currentColor"
                strokeWidth="9"
                strokeLinecap="round"
              />
            </svg>
            <span>4</span>
          </div>

          {/* The cable, drawn over the page. */}
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
            aria-hidden="true"
          >
            <path
              ref={rope}
              fill="none"
              stroke="#6b9bff"
              strokeWidth="3"
              strokeLinecap="round"
              opacity="0.9"
            />
          </svg>
          <button
            ref={dot}
            type="button"
            aria-label="Put the dot back into the ring"
            disabled={connected}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onKeyDown={onKeyDown}
            onClick={(e) => {
              // A click without a drag (keyboard "click" or a tap) also reconnects.
              if (e.detail === 0) reconnect();
            }}
            className={cn(
              "absolute top-0 left-0 z-10 touch-none rounded-full bg-[#6b9bff] outline-offset-4 before:absolute before:-inset-4 before:content-['']",
              connected ? "cursor-default" : grabbing ? "cursor-grabbing" : "cursor-grab",
            )}
            style={{ width: 0, height: 0 }}
          />

          <div className="relative z-20 mx-auto mt-[min(30vw,15rem)] max-w-xl text-center">
            <p className="font-mono text-sm text-[#8b93a1]">404 · page not found</p>
            <h1 className="mt-4 text-4xl leading-[1.02] font-semibold tracking-[-0.03em] sm:text-6xl">
              {connected ? (
                <>
                  Back <span className="accent-serif text-[#9dbbff]">online.</span>
                </>
              ) : (
                <>
                  We lost the <span className="accent-serif text-[#9dbbff]">connection.</span>
                </>
              )}
            </h1>
            <p className="mx-auto mt-5 max-w-md text-lg text-[#c4c8cf]" aria-live="polite">
              {connected
                ? "That's better. This page still doesn't exist, but these ones do."
                : "This page doesn't exist, or its link was typed a little wrong. Drag the dot back into the ring, or pick a way home."}
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link
                ref={home}
                href="/"
                className="inline-flex h-12 items-center rounded-md bg-[#6b9bff] px-6 font-semibold text-[#0b1a33] hover:bg-[#8fb3ff]"
              >
                Take me home
              </Link>
              {connected ? (
                <Link
                  href="/sign-in"
                  className="connect-step inline-flex h-12 items-center rounded-md border border-[#3a404b] px-5 font-medium hover:bg-white/5"
                >
                  Sign in
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={reconnect}
                  className="inline-flex h-12 items-center rounded-md border border-[#3a404b] px-5 font-medium hover:bg-white/5"
                >
                  Reconnect for me
                </button>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
