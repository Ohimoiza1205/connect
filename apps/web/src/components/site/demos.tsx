"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { CallIcon } from "@/components/call/icons";
import { cn } from "@/lib/cn";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";
import { AutoVideo } from "./auto-video";
import { clipPoster, clips, type Clip } from "./media";

/*
 * Small working demos for the home page (D-042), in the spirit of Stripe's live product cards.
 * Each one copies a real Connect feature and can be tried right here: admit someone from the
 * lobby, turn captions on, send a reaction, open breakout rooms, switch noise suppression.
 * They run in the page only; nothing is sent anywhere.
 */

function Card({
  title,
  text,
  children,
  className,
}: {
  title: string;
  text: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <li
      className={cn(
        "flex flex-col overflow-hidden rounded-xl border border-border-subtle bg-white",
        className,
      )}
    >
      <div className="relative min-h-64 flex-1 bg-surface">{children}</div>
      <div className="border-t border-border-subtle p-5 sm:p-6">
        <h3 className="font-semibold">{title}</h3>
        <p className="mt-1 text-text-2">{text}</p>
      </div>
    </li>
  );
}

function DemoButton({
  children,
  onClick,
  pressed,
  variant = "plain",
  className,
}: {
  children: ReactNode;
  onClick: () => void;
  pressed?: boolean;
  variant?: "plain" | "primary";
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      className={cn(
        "inline-flex h-9 items-center justify-center gap-1.5 rounded-md px-3.5 text-sm font-medium transition-colors",
        variant === "primary"
          ? "bg-accent text-on-accent hover:bg-accent-hover"
          : "bg-white text-text ring-1 ring-border hover:bg-surface",
        className,
      )}
    >
      {children}
    </button>
  );
}

function Face({ clip, className }: { clip: Clip; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- small poster frames we serve ourselves
    <img
      src={clipPoster(clip)}
      alt=""
      className={cn("rounded-full object-cover object-[50%_30%]", className)}
    />
  );
}

/* Lobby -------------------------------------------------------------------------------- */

function LobbyDemo() {
  const [state, setState] = useState<"waiting" | "in" | "denied">("waiting");
  const guest = clips.ana;
  return (
    <Card
      className="lg:col-span-2"
      title="You decide who comes in"
      text="Guests wait in the lobby until the host lets them in. Try it."
    >
      <div className="absolute inset-0 flex flex-col bg-[#1b1c1f] p-3">
        <div
          className={cn(
            "grid flex-1 gap-2 transition-all duration-500",
            state === "in" ? "grid-cols-3" : "grid-cols-2",
          )}
        >
          <div className="relative overflow-hidden rounded-lg">
            <AutoVideo clip={clips.host} />
            <TileName name={clips.host.name} />
          </div>
          <div className="relative overflow-hidden rounded-lg">
            <AutoVideo clip={clips.leo} />
            <TileName name={clips.leo.name} />
          </div>
          {state === "in" ? (
            <div className="connect-pop-in relative overflow-hidden rounded-lg">
              <AutoVideo clip={guest} />
              <TileName name={guest.name} />
            </div>
          ) : null}
        </div>
        <div className="absolute inset-x-3 top-3 flex justify-center">
          {state === "waiting" ? (
            <div className="connect-step flex w-full max-w-sm items-center gap-3 rounded-lg bg-white p-2.5 text-[#14171c] shadow-lg">
              <Face clip={guest} className="size-9 shrink-0" />
              <span className="min-w-0 flex-1 text-sm">
                <span className="block truncate font-semibold">{guest.name} wants to join</span>
                <span className="block text-xs text-[#5f6672]">Waiting in the lobby</span>
              </span>
              <button
                type="button"
                onClick={() => setState("denied")}
                className="rounded-md px-2.5 py-1.5 text-sm font-semibold text-[#1d5bd6] hover:bg-[#eef3fd]"
              >
                Deny
              </button>
              <button
                type="button"
                onClick={() => setState("in")}
                className="rounded-md bg-[#1d5bd6] px-3 py-1.5 text-sm font-semibold text-white hover:bg-[#1747a6]"
              >
                Admit
              </button>
            </div>
          ) : (
            <div className="connect-step flex items-center gap-3 rounded-lg bg-white/95 px-3 py-2 text-sm text-[#14171c] shadow-lg">
              <span>
                {state === "in" ? `${guest.name} joined` : `${guest.name} was not let in`}
              </span>
              <button
                type="button"
                onClick={() => setState("waiting")}
                className="font-semibold text-[#1d5bd6] hover:underline"
              >
                Try again
              </button>
            </div>
          )}
        </div>
        <p className="sr-only" aria-live="polite">
          {state === "in" ? `${guest.name} joined the sample meeting.` : ""}
          {state === "denied" ? `${guest.name} was not let in.` : ""}
        </p>
      </div>
    </Card>
  );
}

function TileName({ name }: { name: string }) {
  return (
    <span className="absolute bottom-1.5 left-1.5 rounded bg-black/55 px-1.5 py-0.5 text-xs text-white">
      {name}
    </span>
  );
}

/* Captions ----------------------------------------------------------------------------- */

const CAPTION =
  "Today we will look at fractions. Open the board and draw a circle cut into four equal parts.";

function CaptionsDemo() {
  const [on, setOn] = useState(true);
  const reduced = usePrefersReducedMotion();
  const words = CAPTION.split(" ");
  const [step, setStep] = useState(0);
  const animate = on && !reduced;

  useEffect(() => {
    if (!animate) return;
    const id = window.setInterval(() => setStep((n) => (n + 1) % (words.length + 7)), 260);
    return () => window.clearInterval(id);
  }, [animate, words.length]);

  const count = animate ? Math.min(step, words.length) : words.length;
  const shown = words.slice(0, count).join(" ");
  const visible = shown.split(" ").slice(-9).join(" ");

  return (
    <Card title="Live captions" text="Made on your own device. Nothing is uploaded.">
      <div className="absolute inset-0">
        <AutoVideo clip={clips.teacher} />
        {on ? (
          <div className="absolute inset-x-3 bottom-14 flex justify-center">
            <p className="max-w-[90%] rounded-md bg-black/75 px-3 py-1.5 text-center text-sm leading-snug text-white">
              <span className="block text-[11px] text-white/70">{clips.teacher.name}</span>
              {visible || "\u00a0"}
            </p>
          </div>
        ) : null}
        <div className="absolute right-3 bottom-3">
          <DemoButton
            pressed={on}
            onClick={() => {
              setOn(!on);
              setStep(0);
            }}
          >
            <CallIcon name="cc" size={16} />
            {on ? "Captions on" : "Captions off"}
          </DemoButton>
        </div>
      </div>
    </Card>
  );
}

/* Reactions ---------------------------------------------------------------------------- */

const EMOJI = [
  { e: "👏", label: "Clap" },
  { e: "❤️", label: "Heart" },
  { e: "😂", label: "Laugh" },
  { e: "👍", label: "Thumbs up" },
];

function ReactionsDemo() {
  const [bursts, setBursts] = useState<{ id: number; e: string; x: number }[]>([]);
  const [hand, setHand] = useState(false);
  const next = useRef(0);
  function react(e: string) {
    const id = next.current++;
    const x = 15 + ((id * 37) % 60);
    setBursts((b) => [...b.slice(-11), { id, e, x }]);
    window.setTimeout(() => setBursts((b) => b.filter((v) => v.id !== id)), 2600);
  }
  return (
    <Card
      title="Reactions and raised hands"
      text="Say yes, cheer or ask to speak without unmuting."
    >
      <div className="absolute inset-0">
        <AutoVideo clip={clips.sam} />
        {hand ? (
          <span className="connect-pop-in absolute top-3 left-3 flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-sm font-medium text-[#14171c] shadow">
            <span aria-hidden="true">✋</span> Hand raised
          </span>
        ) : null}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          {bursts.map((b) => (
            <span
              key={b.id}
              className="reaction-rise absolute bottom-14 text-3xl"
              style={{ left: `${b.x}%` }}
            >
              {b.e}
            </span>
          ))}
        </div>
        <div className="absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-center gap-1.5 rounded-full bg-black/55 p-1.5 backdrop-blur">
          {EMOJI.map((x) => (
            <button
              key={x.label}
              type="button"
              onClick={() => react(x.e)}
              className="grid size-9 place-items-center rounded-full text-xl hover:bg-white/15"
            >
              <span aria-hidden="true">{x.e}</span>
              <span className="sr-only">Send {x.label.toLowerCase()}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => setHand(!hand)}
            aria-pressed={hand}
            className={cn(
              "grid size-9 place-items-center rounded-full text-white",
              hand ? "bg-[#8fb3ff] text-[#0b1a33]" : "hover:bg-white/15",
            )}
          >
            <CallIcon name="hand" size={18} />
            <span className="sr-only">Raise hand</span>
          </button>
        </div>
      </div>
    </Card>
  );
}

/* Breakout rooms ----------------------------------------------------------------------- */

const ROOM_PEOPLE = [clips.host, clips.lena, clips.sam, clips.ana, clips.leo, clips.teacher];

function BreakoutDemo() {
  const [open, setOpen] = useState(false);
  // Positions in percent of the stage: everyone together, or split into three rooms.
  const together = ROOM_PEOPLE.map((_, i) => ({
    x: 14 + (i % 3) * 30,
    y: 22 + Math.floor(i / 3) * 40,
  }));
  const rooms = ROOM_PEOPLE.map((_, i) => {
    const room = i % 3;
    const seat = Math.floor(i / 3);
    return { x: 6 + room * 32 + seat * 13, y: 50 };
  });
  const pos = open ? rooms : together;
  return (
    <Card title="Breakout rooms" text="Split into groups, then bring everyone back with one click.">
      <div className="absolute inset-0 bg-[#f4f6fa]">
        {[0, 1, 2].map((r) => (
          <span
            key={r}
            aria-hidden="true"
            className={cn(
              "absolute top-[22%] h-[56%] w-[29%] rounded-xl border-2 border-dashed transition-all duration-500",
              open ? "border-[#b9c8e8] opacity-100" : "border-transparent opacity-0",
            )}
            style={{ left: `${3 + r * 32}%` }}
          >
            <span className="absolute -top-6 left-1 text-xs font-medium text-text-2">
              Room {r + 1}
            </span>
          </span>
        ))}
        {ROOM_PEOPLE.map((c, i) => (
          <span
            key={c.id}
            aria-hidden="true"
            className="absolute size-[3.25rem] transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]"
            style={{ left: `${pos[i]!.x}%`, top: `${pos[i]!.y}%`, transitionDelay: `${i * 40}ms` }}
          >
            <Face clip={c} className="size-full ring-2 ring-white" />
          </span>
        ))}
        <div className="absolute right-3 bottom-3">
          <DemoButton variant="primary" onClick={() => setOpen(!open)} pressed={open}>
            <CallIcon name="rooms" size={16} />
            {open ? "Bring everyone back" : "Open rooms"}
          </DemoButton>
        </div>
        <p className="sr-only" aria-live="polite">
          {open ? "Six people split into three rooms." : "Everyone is back in the main meeting."}
        </p>
      </div>
    </Card>
  );
}

/* Noise suppression -------------------------------------------------------------------- */

function NoiseDemo() {
  const [on, setOn] = useState(true);
  const reduced = usePrefersReducedMotion();
  const [t, setT] = useState(0);
  const id = useId();
  useEffect(() => {
    if (reduced) return;
    const h = window.setInterval(() => setT((v) => v + 1), 110);
    return () => window.clearInterval(h);
  }, [reduced]);
  const bars = Array.from({ length: 36 }, (_, i) => {
    const voice = Math.max(0, Math.sin((i + t) / 3.2) * Math.sin((i - t * 0.6) / 7)) * 0.9;
    const noise = on ? 0 : 0.25 + 0.35 * Math.abs(Math.sin(i * 12.9898 + t * 7.233));
    return Math.round(Math.min(1, 0.06 + voice + noise) * 100);
  });
  return (
    <Card title="Noise suppression" text="Typing, traffic and barking filtered out as you talk.">
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-6 p-6">
        <div className="flex items-center gap-3">
          <Face clip={clips.leo} className="size-11" />
          <div className="flex h-16 items-center gap-[3px]" aria-hidden="true">
            {bars.map((h, i) => (
              <span
                key={i}
                className={cn(
                  "w-1 rounded-full transition-[height] duration-100",
                  on ? "bg-accent" : "bg-[#9aa3b2]",
                )}
                style={{ height: `${h}%` }}
              />
            ))}
          </div>
        </div>
        <label htmlFor={id} className="flex cursor-pointer items-center gap-3 text-sm font-medium">
          <span>Noise suppression</span>
          <button
            id={id}
            type="button"
            role="switch"
            aria-checked={on}
            onClick={() => setOn(!on)}
            className={cn(
              "relative h-6 w-11 rounded-full transition-colors",
              on ? "bg-accent" : "bg-[#c4cad4]",
            )}
          >
            <span
              className={cn(
                "absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform",
                on && "translate-x-5",
              )}
            />
          </button>
        </label>
      </div>
    </Card>
  );
}

export function Demos() {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
      <LobbyDemo />
      <CaptionsDemo />
      <ReactionsDemo />
      <BreakoutDemo />
      <NoiseDemo />
    </ul>
  );
}
