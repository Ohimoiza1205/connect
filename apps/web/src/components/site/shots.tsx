import type { CSSProperties, ReactNode } from "react";
import { CallIcon, type IconName } from "@/components/call/icons";
import { LogoMark } from "@/components/brand/logo";
import { cn } from "@/lib/cn";

/*
 * Product pictures for the public website (D-038). Each one is drawn in HTML on a canvas 1200
 * units wide (see `.shot` in globals.css), copying the real screens of the app with sample
 * people and sample content. They are pictures, not working UI: the whole picture is one
 * image to assistive technology, described by its `label`.
 */

/** One canvas unit, as a CSS length. */
const u = (n: number) => `calc(var(--u) * ${n})`;

type Frame = "window" | "plain";

/** Wraps a picture: a light app window with a title bar, or a plain rounded frame. */
export function Shot({
  label,
  height,
  frame = "window",
  title,
  className,
  children,
}: {
  label: string;
  /** Canvas height in units (the width is always 1200). */
  height: number;
  frame?: Frame;
  title?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <figure
      role="img"
      aria-label={label}
      className={cn(
        "shot overflow-hidden rounded-xl border border-black/[0.08] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04),0_24px_60px_-20px_rgba(16,24,40,0.22)]",
        className,
      )}
    >
      <div className="shot-canvas" aria-hidden="true">
        {frame === "window" ? (
          <div
            className="flex items-center border-b border-black/[0.06] bg-[#f7f8fa]"
            style={{ height: u(40), paddingInline: u(16), gap: u(8) }}
          >
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="rounded-full bg-[#dcdfe4]"
                style={{ width: u(11), height: u(11) }}
              />
            ))}
            <span
              className="mx-auto flex items-center rounded-md bg-white text-[#5f6672] ring-1 ring-black/[0.06]"
              style={{ height: u(24), paddingInline: u(12), gap: u(6), fontSize: u(12) }}
            >
              <span style={{ width: u(15), height: u(15) }} className="grid">
                <LogoMark className="size-full text-[#1d5bd6]" />
              </span>
              {title}
            </span>
            <span style={{ width: u(49) }} />
          </div>
        ) : null}
        <div className="relative overflow-hidden" style={{ height: u(height) }}>
          {children}
        </div>
      </div>
    </figure>
  );
}

/* ------------------------------------------------------------------------------------------
   Sample people. Flat portraits in front of a room wall, so a call looks like a call without
   using photos of real people.
   ------------------------------------------------------------------------------------------ */

type Hair = "short" | "long" | "bun" | "curly" | "crop";
type Prop = "shelf" | "plant" | "frame" | "window";

export type Person = {
  name: string;
  skin: string;
  hair: string;
  hairStyle: Hair;
  shirt: string;
  wall: string;
  prop: Prop;
};

export const people = {
  bello: {
    name: "Ms Bello",
    skin: "#8d5a3b",
    hair: "#1d1715",
    hairStyle: "bun",
    shirt: "#2f6f6a",
    wall: "#e8e1d6",
    prop: "shelf",
  },
  sam: {
    name: "Sam",
    skin: "#f0c6a4",
    hair: "#6b4a2f",
    hairStyle: "short",
    shirt: "#3b5b9a",
    wall: "#dde5ee",
    prop: "frame",
  },
  grace: {
    name: "Grace",
    skin: "#c68863",
    hair: "#2a1d17",
    hairStyle: "long",
    shirt: "#b4584a",
    wall: "#efe6d8",
    prop: "plant",
  },
  leo: {
    name: "Leo",
    skin: "#e2ae86",
    hair: "#3a2a22",
    hairStyle: "curly",
    shirt: "#4b5563",
    wall: "#e1e8df",
    prop: "window",
  },
  kofi: {
    name: "Kofi",
    skin: "#5e3b27",
    hair: "#151110",
    hairStyle: "crop",
    shirt: "#8a6d3b",
    wall: "#e6e1ea",
    prop: "plant",
  },
  maya: {
    name: "Maya",
    skin: "#f3d2b8",
    hair: "#a0522d",
    hairStyle: "long",
    shirt: "#5b4a8a",
    wall: "#f0ebe3",
    prop: "frame",
  },
} satisfies Record<string, Person>;

function RoomProp({ prop }: { prop: Prop }) {
  switch (prop) {
    case "shelf":
      return (
        <g>
          <rect x="24" y="96" width="120" height="6" fill="#00000014" />
          <rect x="36" y="62" width="12" height="34" fill="#b4584a" opacity="0.55" />
          <rect x="50" y="68" width="10" height="28" fill="#2f6f6a" opacity="0.5" />
          <rect x="62" y="58" width="14" height="38" fill="#d9a441" opacity="0.55" />
          <rect x="100" y="76" width="26" height="20" rx="3" fill="#00000012" />
        </g>
      );
    case "plant":
      return (
        <g>
          <rect x="318" y="196" width="40" height="44" rx="4" fill="#c9b8a3" />
          <ellipse
            cx="326"
            cy="178"
            rx="14"
            ry="30"
            fill="#5f8f6a"
            transform="rotate(-20 326 178)"
          />
          <ellipse
            cx="350"
            cy="172"
            rx="13"
            ry="32"
            fill="#4f7f5a"
            transform="rotate(18 350 172)"
          />
          <ellipse cx="338" cy="160" rx="11" ry="30" fill="#6b9c75" />
        </g>
      );
    case "frame":
      return (
        <g>
          <rect x="296" y="40" width="78" height="96" fill="#ffffff" opacity="0.7" />
          <rect x="304" y="48" width="62" height="80" fill="#c7d3e0" />
          <path d="M304 128 L326 98 L340 112 L352 96 L366 128 Z" fill="#9fb3c8" />
        </g>
      );
    case "window":
      return (
        <g>
          <rect x="22" y="26" width="110" height="130" fill="#f6f8fb" />
          <rect
            x="22"
            y="26"
            width="110"
            height="130"
            fill="none"
            stroke="#00000012"
            strokeWidth="6"
          />
          <rect x="74" y="26" width="6" height="130" fill="#00000012" />
        </g>
      );
  }
}

function HairBack({ style, color }: { style: Hair; color: string }) {
  if (style === "long")
    return (
      <path
        d="M150 148 C148 100 174 84 200 84 C226 84 252 100 250 148 L254 232 Q200 250 146 232 Z"
        fill={color}
      />
    );
  if (style === "bun") return <circle cx="200" cy="80" r="22" fill={color} />;
  if (style === "curly")
    return (
      <g fill={color}>
        {[
          [160, 122],
          [168, 100],
          [184, 88],
          [204, 84],
          [224, 90],
          [238, 104],
          [244, 124],
          [154, 144],
          [246, 146],
        ].map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="18" />
        ))}
      </g>
    );
  return null;
}

function HairFront({ style, color }: { style: Hair; color: string }) {
  switch (style) {
    case "short":
      return (
        <path
          d="M157 142 C154 100 178 88 202 88 C226 88 248 102 243 142 C238 120 224 110 200 112 C182 114 164 122 157 142 Z"
          fill={color}
        />
      );
    case "crop":
      return (
        <path
          d="M159 132 C160 104 180 94 200 94 C222 94 240 104 241 132 C232 116 220 110 200 110 C180 110 166 118 159 132 Z"
          fill={color}
        />
      );
    case "long":
    case "bun":
      return (
        <path
          d="M156 146 C152 102 176 88 200 88 C226 88 250 104 244 146 C236 122 220 112 196 114 C178 116 162 128 156 146 Z"
          fill={color}
        />
      );
    case "curly":
      return null;
  }
}

/** A sample person on camera, filling its box. */
export function Portrait({ person, className }: { person: Person; className?: string }) {
  const p = person;
  return (
    <svg
      viewBox="0 0 400 300"
      preserveAspectRatio="xMidYMid slice"
      className={cn("block size-full", className)}
      aria-hidden="true"
    >
      <rect width="400" height="300" fill={p.wall} />
      <rect y="240" width="400" height="60" fill="#00000008" />
      <RoomProp prop={p.prop} />
      <HairBack style={p.hairStyle} color={p.hair} />
      <path d="M92 300 C98 236 140 214 200 211 C260 214 302 236 308 300 Z" fill={p.shirt} />
      <path d="M176 214 Q200 236 224 214 Z" fill="#00000022" />
      <rect x="185" y="176" width="30" height="44" rx="12" fill={p.skin} />
      <rect x="185" y="190" width="30" height="16" fill="#00000018" />
      <ellipse cx="157" cy="150" rx="8" ry="12" fill={p.skin} />
      <ellipse cx="243" cy="150" rx="8" ry="12" fill={p.skin} />
      <ellipse cx="200" cy="146" rx="43" ry="51" fill={p.skin} />
      <HairFront style={p.hairStyle} color={p.hair} />
    </svg>
  );
}

function Initials({ name, color }: { name: string; color: string }) {
  const letters = name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2);
  return (
    <span
      className="grid place-items-center rounded-full font-medium text-white"
      style={{ width: u(34), height: u(34), fontSize: u(13), background: color }}
    >
      {letters}
    </span>
  );
}

function Icon({ name, size }: { name: IconName; size: number }) {
  return (
    <span className="inline-grid place-items-center" style={{ width: u(size), height: u(size) }}>
      <CallIcon name={name} size="100%" />
    </span>
  );
}

/* ------------------------------------------------------------------------------------------
   Meeting
   ------------------------------------------------------------------------------------------ */

function Tile({
  person,
  speaking,
  muted,
  style,
}: {
  person: Person;
  speaking?: boolean;
  muted?: boolean;
  style?: CSSProperties;
}) {
  return (
    <div
      className="relative overflow-hidden bg-[#2d2f33]"
      style={{ borderRadius: u(12), ...style }}
    >
      <Portrait person={person} />
      {speaking ? (
        <span
          className="absolute inset-0 ring-[#6b9bff] ring-inset"
          style={{ borderRadius: u(12), boxShadow: `inset 0 0 0 ${u(3)} #6b9bff` }}
        />
      ) : null}
      <span
        className="absolute flex items-center rounded-md bg-black/55 text-white"
        style={{
          left: u(10),
          bottom: u(10),
          height: u(26),
          paddingInline: u(9),
          gap: u(6),
          fontSize: u(13),
        }}
      >
        {speaking ? (
          <span className="flex items-end" style={{ gap: u(2), height: u(12) }}>
            {[0.5, 1, 0.7].map((h, i) => (
              <span
                key={i}
                className="rounded-full bg-[#8fb3ff]"
                style={{ width: u(3), height: `${h * 100}%` }}
              />
            ))}
          </span>
        ) : null}
        {person.name}
      </span>
      {muted ? (
        <span
          className="absolute grid place-items-center rounded-full bg-black/55 text-white"
          style={{ right: u(10), top: u(10), width: u(28), height: u(28) }}
        >
          <Icon name="micOff" size={16} />
        </span>
      ) : null}
    </div>
  );
}

function ControlButton({ name, active }: { name: IconName; active?: boolean }) {
  return (
    <span
      className={cn(
        "grid place-items-center rounded-full",
        active ? "bg-[#8fb3ff] text-[#0b1a33]" : "bg-[#3c4043] text-[#e8eaed]",
      )}
      style={{ width: u(46), height: u(46) }}
    >
      <Icon name={name} size={22} />
    </span>
  );
}

/** A meeting in gallery view, with someone waiting in the lobby. */
export function MeetingShot({ className, lobby = true }: { className?: string; lobby?: boolean }) {
  const grid: { p: Person; speaking?: boolean; muted?: boolean }[] = [
    { p: people.bello, speaking: true },
    { p: people.sam },
    { p: people.grace },
    { p: people.leo, muted: true },
    { p: people.kofi, muted: true },
    { p: people.maya, muted: true },
  ];
  return (
    <Shot
      label="A Connect meeting in gallery view with six people, one speaking, and a notice that someone is waiting to join."
      height={700}
      title="Weekly planning"
      className={className}
    >
      <div
        className="absolute inset-0 flex flex-col bg-[#1b1c1f] text-[#e8eaed]"
        style={{ padding: u(16) }}
      >
        <div
          className="grid flex-1"
          style={{
            gridTemplateColumns: "repeat(3, 1fr)",
            gridTemplateRows: "repeat(2, 1fr)",
            gap: u(10),
          }}
        >
          {grid.map((t) => (
            <Tile key={t.p.name} person={t.p} speaking={t.speaking} muted={t.muted} />
          ))}
        </div>
        <div className="flex items-center" style={{ height: u(76), paddingTop: u(14) }}>
          <span className="flex-1 text-[#bdc1c6]" style={{ fontSize: u(14) }}>
            10:24 <span style={{ marginInline: u(8) }}>|</span> kpw-qrsz-tna
          </span>
          <span className="flex items-center" style={{ gap: u(10) }}>
            <ControlButton name="mic" />
            <ControlButton name="cam" />
            <ControlButton name="share" />
            <ControlButton name="board" />
            <ControlButton name="hand" />
            <ControlButton name="more" />
            <span
              className="grid place-items-center rounded-full bg-[#ea4335] text-white"
              style={{ width: u(64), height: u(46) }}
            >
              <Icon name="end" size={24} />
            </span>
          </span>
          <span className="flex flex-1 justify-end text-[#e8eaed]" style={{ gap: u(14) }}>
            <Icon name="people" size={24} />
            <Icon name="chat" size={22} />
          </span>
        </div>
        {lobby ? (
          <div
            className="absolute flex items-center rounded-lg bg-white text-[#14171c] shadow-[0_8px_30px_rgba(0,0,0,0.35)]"
            style={{
              left: "50%",
              top: u(28),
              transform: "translateX(-50%)",
              padding: u(12),
              paddingLeft: u(14),
              gap: u(12),
              fontSize: u(14),
            }}
          >
            <Initials name="Ada Okafor" color="#7c5cc4" />
            <span>
              <span className="block font-semibold">Ada Okafor wants to join</span>
              <span className="block text-[#5f6672]" style={{ fontSize: u(12.5) }}>
                Waiting in the lobby
              </span>
            </span>
            <span
              className="rounded-md text-[#1d5bd6]"
              style={{ padding: `${u(8)} ${u(12)}`, fontWeight: 600 }}
            >
              Deny
            </span>
            <span
              className="rounded-md bg-[#1d5bd6] text-white"
              style={{ padding: `${u(8)} ${u(14)}`, fontWeight: 600 }}
            >
              Admit
            </span>
          </div>
        ) : null}
      </div>
    </Shot>
  );
}

/** The check before joining: camera preview, devices and the Join button. */
export function PrejoinShot({ className }: { className?: string }) {
  return (
    <Shot
      label="The screen before joining a meeting, with a camera preview, microphone and camera buttons, a name field and a Join now button."
      height={640}
      title="Design review"
      className={className}
    >
      <div
        className="absolute inset-0 grid items-center bg-white"
        style={{ gridTemplateColumns: `1fr ${u(330)}`, gap: u(44), padding: `0 ${u(56)}` }}
      >
        <div>
          <div
            className="relative overflow-hidden bg-[#202124]"
            style={{ aspectRatio: "16 / 10", borderRadius: u(12) }}
          >
            <Portrait person={people.grace} />
            <span
              className="absolute inset-x-0 flex justify-center"
              style={{ bottom: u(16), gap: u(12) }}
            >
              <span
                className="grid place-items-center rounded-full bg-black/45 text-white ring-1 ring-white/40"
                style={{ width: u(50), height: u(50) }}
              >
                <Icon name="mic" size={22} />
              </span>
              <span
                className="grid place-items-center rounded-full bg-black/45 text-white ring-1 ring-white/40"
                style={{ width: u(50), height: u(50) }}
              >
                <Icon name="cam" size={22} />
              </span>
              <span
                className="grid place-items-center rounded-full bg-black/45 text-white ring-1 ring-white/40"
                style={{ width: u(50), height: u(50) }}
              >
                <Icon name="effects" size={22} />
              </span>
            </span>
          </div>
          <div
            className="flex items-center text-[#3d434d]"
            style={{ marginTop: u(14), gap: u(10), fontSize: u(13) }}
          >
            <Icon name="mic" size={16} />
            <span
              className="overflow-hidden rounded-sm bg-[#e4e7eb]"
              style={{ width: u(120), height: u(6) }}
            >
              <span className="block h-full bg-[#1e7f4f]" style={{ width: "62%" }} />
            </span>
            Microphone working
          </div>
        </div>
        <div className="text-[#14171c]">
          <div className="text-[#5f6672]" style={{ fontSize: u(14) }}>
            Meeting with Kofi Mensah
          </div>
          <div
            className="font-semibold tracking-tight"
            style={{ fontSize: u(30), marginTop: u(4) }}
          >
            Design review
          </div>
          <div style={{ marginTop: u(24), fontSize: u(13), fontWeight: 500 }}>Your name</div>
          <div
            className="flex items-center rounded-md border border-[#8a919c]"
            style={{ height: u(44), paddingInline: u(12), marginTop: u(6), fontSize: u(15) }}
          >
            Grace Adeyemi
          </div>
          <div
            className="grid place-items-center rounded-md bg-[#1d5bd6] font-medium text-white"
            style={{ height: u(48), marginTop: u(18), fontSize: u(16) }}
          >
            Join now
          </div>
          <div className="text-[#5f6672]" style={{ fontSize: u(13), marginTop: u(14) }}>
            3 people are in the meeting
          </div>
        </div>
      </div>
    </Shot>
  );
}

/* ------------------------------------------------------------------------------------------
   Whiteboard
   ------------------------------------------------------------------------------------------ */

function ToolIcon({ d, active }: { d: string; active?: boolean }) {
  return (
    <span
      className={cn(
        "grid place-items-center rounded-md",
        active ? "bg-[#e0e9fb] text-[#1d5bd6]" : "text-[#3d434d]",
      )}
      style={{ width: u(34), height: u(34) }}
    >
      <svg
        viewBox="0 0 24 24"
        style={{ width: u(18), height: u(18) }}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={d} />
      </svg>
    </span>
  );
}

function Cursor({ x, y, name, color }: { x: number; y: number; name: string; color: string }) {
  return (
    <span className="absolute" style={{ left: u(x), top: u(y) }}>
      <svg viewBox="0 0 16 16" style={{ width: u(20), height: u(20) }}>
        <path
          d="M1 1 L14 7 L8 8.5 L6 15 Z"
          fill={color}
          stroke="white"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      </svg>
      <span
        className="absolute rounded-md text-white"
        style={{
          left: u(16),
          top: u(18),
          background: color,
          fontSize: u(12),
          padding: `${u(2)} ${u(8)}`,
          fontWeight: 500,
        }}
      >
        {name}
      </span>
    </span>
  );
}

function Sticky({
  x,
  y,
  w,
  h,
  color,
  rotate,
  children,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  rotate: number;
  children: ReactNode;
}) {
  return (
    <div
      className="absolute font-hand text-[#1e1e1e] shadow-[0_2px_6px_rgba(0,0,0,0.08)]"
      style={{
        left: u(x),
        top: u(y),
        width: u(w),
        height: u(h),
        background: color,
        transform: `rotate(${rotate}deg)`,
        padding: u(18),
        fontSize: u(26),
        lineHeight: 1.25,
      }}
    >
      {children}
    </div>
  );
}

/** A shared whiteboard with two people drawing. */
export function BoardShot({ className }: { className?: string }) {
  const tools = [
    "M5 3 L19 12 L12 13 L9 20 Z",
    "M4 20 L8 19 L19 8 L16 5 L5 16 Z",
    "M4 6 h16 v12 h-16 Z",
    "M12 4 a8 8 0 1 0 0.01 0",
    "M5 19 L19 5 M13 5 h6 v6",
    "M6 6 h12 M12 6 v13",
    "M5 5 h14 v10 l-4 4 h-10 Z",
  ];
  return (
    <Shot
      label="A shared whiteboard explaining one half plus one quarter with a circle cut into quarters, two sticky notes and two people's cursors."
      height={720}
      title="Fractions, Year 7"
      className={className}
    >
      <div
        className="absolute inset-0 bg-white"
        style={{
          backgroundImage: "radial-gradient(#d9dde3 1px, transparent 1px)",
          backgroundSize: `${u(24)} ${u(24)}`,
        }}
      >
        <div
          className="absolute flex items-center rounded-lg bg-white shadow-[0_1px_3px_rgba(16,24,40,0.12),0_0_0_1px_rgba(16,24,40,0.06)]"
          style={{
            left: "50%",
            top: u(18),
            transform: "translateX(-50%)",
            padding: u(5),
            gap: u(2),
          }}
        >
          {tools.map((d, i) => (
            <ToolIcon key={d} d={d} active={i === 1} />
          ))}
          <span
            className="bg-[#e4e7eb]"
            style={{ width: u(1), height: u(24), marginInline: u(6) }}
          />
          {["#1e1e1e", "#1d5bd6", "#2f9e44", "#e8590c"].map((c, i) => (
            <span
              key={c}
              className="rounded-full"
              style={{
                width: u(20),
                height: u(20),
                background: c,
                margin: u(5),
                boxShadow: i === 0 ? `0 0 0 ${u(2)} white, 0 0 0 ${u(4)} #1d5bd6` : undefined,
              }}
            />
          ))}
        </div>
        <div
          className="absolute flex items-center"
          style={{ right: u(18), top: u(20), gap: u(10) }}
        >
          <span className="flex">
            {[
              ["Ms Bello", "#2f6f6a"],
              ["Sam", "#1d5bd6"],
              ["Grace", "#c2410c"],
            ].map(([n, c], i) => (
              <span
                key={n}
                style={{
                  marginLeft: i ? u(-8) : 0,
                  borderRadius: "999px",
                  boxShadow: `0 0 0 ${u(2)} white`,
                }}
              >
                <Initials name={n} color={c} />
              </span>
            ))}
          </span>
          <span
            className="rounded-md bg-[#1d5bd6] font-medium text-white"
            style={{ padding: `${u(8)} ${u(14)}`, fontSize: u(14) }}
          >
            Share
          </span>
        </div>

        <div
          className="absolute font-hand text-[#1e1e1e]"
          style={{ left: u(110), top: u(130), fontSize: u(64) }}
        >
          1/2 + 1/4 = ?
        </div>
        <svg
          className="absolute"
          style={{ left: u(130), top: u(270), width: u(300), height: u(300) }}
          viewBox="0 0 300 300"
        >
          <path d="M150 150 L150 30 A120 120 0 0 1 150 270 Z" fill="#a5c8ff" />
          <path d="M150 150 L150 270 A120 120 0 0 1 30 150 Z" fill="#ffc9a0" />
          <circle cx="150" cy="150" r="120" fill="none" stroke="#1e1e1e" strokeWidth="4" />
          <path
            d="M150 30 L150 270 M30 150 L270 150"
            stroke="#1e1e1e"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        </svg>
        <svg
          className="absolute"
          style={{ left: u(450), top: u(380), width: u(150), height: u(80) }}
          viewBox="0 0 150 80"
        >
          <path
            d="M6 50 C40 30 90 28 132 40"
            fill="none"
            stroke="#1e1e1e"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path
            d="M116 26 L134 41 L114 52"
            fill="none"
            stroke="#1e1e1e"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <div
          className="absolute font-hand text-[#2f9e44]"
          style={{ left: u(620), top: u(370), fontSize: u(72) }}
        >
          = 3/4
        </div>
        <svg
          className="absolute"
          style={{ left: u(612), top: u(470), width: u(220), height: u(30) }}
          viewBox="0 0 220 30"
        >
          <path
            d="M6 18 C60 8 150 10 214 16"
            fill="none"
            stroke="#2f9e44"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </svg>
        <Sticky x={820} y={150} w={250} h={170} color="#fff3bf" rotate={-2}>
          Think pizza: two quarters and one more quarter
        </Sticky>
        <Sticky x={880} y={430} w={210} h={140} color="#d0ebff" rotate={1.5}>
          Next: 2/3 + 1/6
        </Sticky>
        <Cursor x={700} y={500} name="Sam" color="#1d5bd6" />
        <Cursor x={1040} y={360} name="Grace" color="#c2410c" />
        <span
          className="absolute rounded-md bg-white text-[#5f6672] ring-1 ring-black/[0.06]"
          style={{ left: u(18), bottom: u(18), padding: `${u(6)} ${u(10)}`, fontSize: u(13) }}
        >
          100%
        </span>
        <span
          className="absolute text-[#5f6672]"
          style={{ right: u(22), bottom: u(22), fontSize: u(13) }}
        >
          Saved
        </span>
      </div>
    </Shot>
  );
}

/* ------------------------------------------------------------------------------------------
   Classroom
   ------------------------------------------------------------------------------------------ */

function NavItem({ label, active }: { label: string; active?: boolean }) {
  return (
    <div
      className={cn(
        "rounded-md",
        active ? "bg-[#eef3fd] font-medium text-[#1d5bd6]" : "text-[#3d434d]",
      )}
      style={{ padding: `${u(8)} ${u(12)}`, fontSize: u(14) }}
    >
      {label}
    </div>
  );
}

/** A class page with the class call, upcoming work and an assignment being handed in. */
export function ClassShot({ className }: { className?: string }) {
  return (
    <Shot
      label="A Connect class page for Year 7 Maths with a Join class call button, upcoming work and an assignment that 18 of 24 students have handed in."
      height={720}
      title="Year 7 Maths"
      className={className}
    >
      <div className="absolute inset-0 flex bg-white text-[#14171c]">
        <div
          className="shrink-0 border-r border-[#e4e7eb]"
          style={{ width: u(220), padding: u(14) }}
        >
          <div
            className="flex items-center font-semibold"
            style={{ gap: u(8), fontSize: u(17), padding: `${u(6)} ${u(8)} ${u(18)}` }}
          >
            <span style={{ width: u(24), height: u(24) }} className="grid">
              <LogoMark className="size-full text-[#1d5bd6]" />
            </span>
            connect
          </div>
          {["Home", "Meetings", "Classes", "Boards", "Calendar", "Messages"].map((l) => (
            <NavItem key={l} label={l} active={l === "Classes"} />
          ))}
        </div>
        <div className="flex-1" style={{ padding: `${u(22)} ${u(28)}` }}>
          <div
            className="flex items-end justify-between rounded-xl bg-[#1e6b4f] text-white"
            style={{ padding: `${u(26)} ${u(26)} ${u(22)}`, height: u(150) }}
          >
            <div>
              <div className="font-semibold tracking-tight" style={{ fontSize: u(30) }}>
                Year 7 Maths
              </div>
              <div className="opacity-85" style={{ fontSize: u(14), marginTop: u(4) }}>
                Ms Bello · 24 students
              </div>
            </div>
            <span
              className="flex items-center rounded-md bg-white font-medium text-[#1e6b4f]"
              style={{ padding: `${u(10)} ${u(16)}`, gap: u(8), fontSize: u(14) }}
            >
              <Icon name="cam" size={18} />
              Join class call
            </span>
          </div>
          <div
            className="flex border-b border-[#e4e7eb]"
            style={{ gap: u(26), marginTop: u(16), fontSize: u(14) }}
          >
            {["Stream", "Classwork", "People", "Grades"].map((t, i) => (
              <span
                key={t}
                className={i === 0 ? "font-medium text-[#1d5bd6]" : "text-[#5f6672]"}
                style={{
                  paddingBottom: u(10),
                  boxShadow: i === 0 ? `inset 0 ${u(-2)} 0 #1d5bd6` : undefined,
                }}
              >
                {t}
              </span>
            ))}
          </div>
          <div
            className="grid"
            style={{ gridTemplateColumns: `${u(250)} 1fr`, gap: u(22), marginTop: u(20) }}
          >
            <div className="h-fit rounded-lg border border-[#e4e7eb]" style={{ padding: u(16) }}>
              <div className="font-semibold" style={{ fontSize: u(14) }}>
                Upcoming
              </div>
              {[
                ["Fractions worksheet", "Due Friday"],
                ["Quiz: decimals", "Due Monday"],
              ].map(([t, d]) => (
                <div key={t} style={{ marginTop: u(12) }}>
                  <div style={{ fontSize: u(14) }}>{t}</div>
                  <div className="text-[#5f6672]" style={{ fontSize: u(12.5) }}>
                    {d}
                  </div>
                </div>
              ))}
            </div>
            <div className="grid" style={{ gap: u(14) }}>
              <div className="rounded-lg border border-[#e4e7eb]" style={{ padding: u(18) }}>
                <div className="flex items-center" style={{ gap: u(12) }}>
                  <span
                    className="grid place-items-center rounded-full bg-[#eef3fd] text-[#1d5bd6]"
                    style={{ width: u(38), height: u(38) }}
                  >
                    <Icon name="pen" size={18} />
                  </span>
                  <div className="flex-1">
                    <div className="font-medium" style={{ fontSize: u(15) }}>
                      Fractions worksheet
                    </div>
                    <div className="text-[#5f6672]" style={{ fontSize: u(12.5) }}>
                      Assignment · Due Friday, 5 PM
                    </div>
                  </div>
                  <span className="text-[#3d434d]" style={{ fontSize: u(13) }}>
                    18 of 24 handed in
                  </span>
                </div>
                <div
                  className="overflow-hidden rounded-full bg-[#e4e7eb]"
                  style={{ height: u(6), marginTop: u(14) }}
                >
                  <div className="h-full rounded-full bg-[#1e7f4f]" style={{ width: "75%" }} />
                </div>
              </div>
              <div className="rounded-lg border border-[#e4e7eb]" style={{ padding: u(18) }}>
                <div className="flex items-center" style={{ gap: u(10) }}>
                  <Initials name="Ms Bello" color="#2f6f6a" />
                  <div>
                    <div className="font-medium" style={{ fontSize: u(14) }}>
                      Ms Bello
                    </div>
                    <div className="text-[#5f6672]" style={{ fontSize: u(12) }}>
                      Yesterday
                    </div>
                  </div>
                </div>
                <div className="text-[#3d434d]" style={{ fontSize: u(14), marginTop: u(10) }}>
                  The board from today&apos;s lesson is in Materials. Have a look before the quiz.
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Shot>
  );
}
