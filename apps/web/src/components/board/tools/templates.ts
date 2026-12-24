"use client";
import type { Skeleton, Skeletons } from "./scene";

/** Clear letters for headings; what people write stays in handwriting (Excalidraw's font numbers). */
const CLEAR = 6;
const INK = "#1e1e1e";
const GREY = "#868e96";
const EDGE = "#ced4da";
export const NOTE_COLORS = {
  Yellow: "#ffec99",
  Green: "#b2f2bb",
  Blue: "#a5d8ff",
  Pink: "#fcc2d7",
  Orange: "#ffd8a8",
  Purple: "#d0bfff",
} as const;
const { Yellow, Green, Blue, Pink, Orange, Purple } = NOTE_COLORS;

export const words = (x: number, y: number, text: string, size = 20, more = {}): Skeleton =>
  ({
    type: "text",
    x,
    y,
    text,
    fontSize: size,
    fontFamily: CLEAR,
    strokeColor: INK,
    ...more,
  }) as Skeleton;

const area = (x: number, y: number, width: number, height: number, more = {}): Skeleton =>
  ({
    type: "rectangle",
    x,
    y,
    width,
    height,
    roughness: 0,
    strokeColor: EDGE,
    strokeWidth: 1,
    backgroundColor: "transparent",
    fillStyle: "solid",
    roundness: { type: 3 },
    ...more,
  }) as Skeleton;

const line = (x: number, y: number, dx: number, dy: number, more = {}): Skeleton =>
  ({
    type: "line",
    x,
    y,
    width: Math.abs(dx),
    height: Math.abs(dy),
    points: [
      [0, 0],
      [dx, dy],
    ],
    roughness: 0,
    strokeColor: EDGE,
    strokeWidth: 2,
    ...more,
  }) as Skeleton;

export const note = (
  x: number,
  y: number,
  color: string,
  text = "",
  size = 200,
  id?: string,
): Skeleton =>
  ({
    type: "rectangle",
    ...(id ? { id } : {}),
    x,
    y,
    width: size,
    height: size,
    roughness: 0,
    strokeColor: "transparent",
    backgroundColor: color,
    fillStyle: "solid",
    strokeWidth: 1,
    roundness: null,
    customData: { made: { kind: "note" } },
    ...(text ? { label: { text, fontSize: 20, strokeColor: INK } } : {}),
  }) as Skeleton;

/** Columns with a coloured heading, and a note or two to show how it is meant. */
function columns(names: [string, string][], width = 260, height = 620): Skeletons {
  return names.flatMap(([name, color], i) => {
    const x = i * (width + 20);
    return [
      area(x, 0, width, height, { backgroundColor: "#f8f9fa", strokeColor: "transparent" }),
      area(x + 12, 12, width - 24, 48, {
        backgroundColor: color,
        strokeColor: "transparent",
        label: { text: name, fontSize: 20, fontFamily: CLEAR, strokeColor: INK },
      }),
    ];
  });
}

function quarters(names: [string, string][], width = 400, height = 300): Skeletons {
  return names.flatMap(([name, color], i) => {
    const x = (i % 2) * (width + 16);
    const y = Math.floor(i / 2) * (height + 16);
    return [
      area(x, y, width, height, { backgroundColor: color, strokeColor: "transparent" }),
      words(x + 20, y + 16, name, 24),
    ];
  });
}

/** Boxes in rows, each of which can be written in. The first row is the heading. */
export function table(rows: number, cols: number, names: string[] = [], width = 160, height = 56) {
  return Array.from({ length: rows * cols }, (_, i): Skeleton => {
    const [row, col] = [Math.floor(i / cols), i % cols];
    const text = names[i];
    return area(col * width, row * height, width, height, {
      strokeColor: GREY,
      roundness: null,
      backgroundColor: row === 0 ? "#e7f0ff" : "#ffffff",
      ...(text ? { label: { text, fontSize: 18, fontFamily: CLEAR, strokeColor: INK } } : {}),
    });
  });
}

const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

function numberLine(from: number, to: number): Skeletons {
  const gap = 56;
  const count = to - from;
  return [
    {
      type: "arrow",
      x: -30,
      y: 0,
      width: count * gap + 60,
      height: 0,
      points: [
        [0, 0],
        [count * gap + 60, 0],
      ],
      startArrowhead: "arrow",
      endArrowhead: "arrow",
      roughness: 0,
      strokeColor: INK,
      strokeWidth: 2,
    } as Skeleton,
    ...Array.from({ length: count + 1 }, (_, i) => [
      line(i * gap, -10, 0, 20, { strokeColor: INK }),
      words(i * gap - 8, 18, String(from + i).replace("-", "−"), 18),
    ]).flat(),
  ];
}

function fractions(): Skeletons {
  const colors = [Yellow, Blue, Green, Orange, Pink, Purple];
  return [1, 2, 3, 4, 6, 8].flatMap((n, row) =>
    Array.from({ length: n }, (_, i) =>
      area((i * 720) / n, row * 64, 720 / n, 60, {
        backgroundColor: colors[row],
        strokeColor: "#ffffff",
        strokeWidth: 2,
        roundness: null,
        label: {
          text: n === 1 ? "1" : `1/${n}`,
          fontSize: 20,
          fontFamily: CLEAR,
          strokeColor: INK,
        },
      }),
    ),
  );
}

export type Template = {
  id: string;
  name: string;
  group: "Teach" | "Plan" | "Think";
  draw: () => Skeletons;
};

export const TEMPLATES: readonly Template[] = [
  {
    id: "brainstorm",
    name: "Brainstorm",
    group: "Think",
    draw: () => [
      words(0, 0, "What do we want to find out?", 32),
      ...[Yellow, Blue, Green, Pink, Orange, Purple, Yellow, Blue].map((c, i) =>
        note((i % 4) * 224, 72 + Math.floor(i / 4) * 224, c),
      ),
    ],
  },
  {
    id: "pros-cons",
    name: "For and against",
    group: "Think",
    draw: () =>
      columns(
        [
          ["For", Green],
          ["Against", Pink],
        ],
        360,
      ),
  },
  {
    id: "venn",
    name: "Compare two things",
    group: "Think",
    draw: () => [
      ...[
        [0, Blue],
        [300, Yellow],
      ].map(
        ([x, c]) =>
          ({
            type: "ellipse",
            x,
            y: 60,
            width: 480,
            height: 420,
            roughness: 0,
            strokeColor: GREY,
            strokeWidth: 2,
            backgroundColor: c,
            fillStyle: "solid",
            opacity: 50,
          }) as Skeleton,
      ),
      words(150, 0, "First", 28),
      words(540, 0, "Second", 28),
      words(350, 100, "Both", 22),
    ],
  },
  {
    id: "swot",
    name: "SWOT",
    group: "Think",
    draw: () =>
      quarters([
        ["Strengths", "#d3f9d8"],
        ["Weaknesses", "#ffe3e3"],
        ["Opportunities", "#d0ebff"],
        ["Threats", "#fff3bf"],
      ]),
  },
  {
    id: "retro",
    name: "Look back",
    group: "Think",
    draw: () =>
      columns([
        ["Went well", Green],
        ["Went badly", Pink],
        ["Do next time", Blue],
      ]),
  },
  {
    id: "kanban",
    name: "To-do board",
    group: "Plan",
    draw: () => [
      ...columns([
        ["To do", Yellow],
        ["Doing", Blue],
        ["Done", Green],
      ]),
      note(30, 80, Yellow, "", 200),
    ],
  },
  {
    id: "week",
    name: "Week",
    group: "Plan",
    draw: () =>
      table(
        6,
        6,
        [
          "",
          ...days,
          ...["8:00", "10:00", "12:00", "14:00", "16:00"].flatMap((t) => [t, "", "", "", "", ""]),
        ],
        150,
        84,
      ),
  },
  {
    id: "timeline",
    name: "Timeline",
    group: "Plan",
    draw: () => [
      {
        type: "arrow",
        x: 0,
        y: 200,
        width: 960,
        height: 0,
        points: [
          [0, 0],
          [960, 0],
        ],
        roughness: 0,
        strokeColor: INK,
        strokeWidth: 4,
      } as Skeleton,
      ...[Blue, Green, Yellow, Orange].flatMap((c, i) => [
        line(110 + i * 220, 200, 0, i % 2 ? 44 : -44, { strokeColor: GREY }),
        area(20 + i * 220, i % 2 ? 244 : 36, 180, 120, {
          backgroundColor: c,
          strokeColor: "transparent",
          label: { text: `Step ${i + 1}`, fontSize: 20, fontFamily: CLEAR, strokeColor: INK },
        }),
      ]),
    ],
  },
  {
    id: "meeting",
    name: "Meeting",
    group: "Plan",
    draw: () =>
      columns(
        [
          ["Topics", Blue],
          ["Decided", Green],
          ["Who does what", Orange],
        ],
        320,
        520,
      ),
  },
  {
    id: "lesson",
    name: "Lesson plan",
    group: "Teach",
    draw: () => [
      words(0, 0, "Lesson:", 32),
      ...[
        ["Today we learn", 0, 64, 760, 100, "#e7f0ff"],
        ["Start", 0, 180, 240, 300, "#fff3bf"],
        ["Together", 260, 180, 240, 300, "#d3f9d8"],
        ["On your own", 520, 180, 240, 300, "#ffe8cc"],
        ["Homework", 0, 500, 760, 100, "#f3f0ff"],
      ].flatMap(([name, x, y, w, h, c]) => [
        area(x as number, y as number, w as number, h as number, {
          backgroundColor: c,
          strokeColor: "transparent",
        }),
        words((x as number) + 16, (y as number) + 14, name as string, 22),
      ]),
    ],
  },
  {
    id: "kwl",
    name: "Know, wonder, learned",
    group: "Teach",
    draw: () =>
      columns(
        [
          ["I know", Blue],
          ["I wonder", Yellow],
          ["I learned", Green],
        ],
        300,
        560,
      ),
  },
  {
    id: "story",
    name: "Story map",
    group: "Teach",
    draw: () =>
      [
        ["Who", 0, 0, Yellow],
        ["Where and when", 340, 0, Blue],
        ["Beginning", 0, 220, "#f1f3f5"],
        ["Middle", 340, 220, "#f1f3f5"],
        ["End", 680, 220, "#f1f3f5"],
        ["The problem", 680, 0, Pink],
      ].flatMap(([name, x, y, c]) => [
        area(x as number, y as number, 320, 200, {
          backgroundColor: c,
          strokeColor: "transparent",
        }),
        words((x as number) + 16, (y as number) + 14, name as string, 22),
      ]),
  },
  { id: "number-line", name: "Number line", group: "Teach", draw: () => numberLine(-10, 10) },
  { id: "fractions", name: "Fractions", group: "Teach", draw: fractions },
  {
    id: "times",
    name: "Times table",
    group: "Teach",
    draw: () =>
      table(
        11,
        11,
        Array.from({ length: 121 }, (_, i) => {
          const [a, b] = [Math.floor(i / 11), i % 11];
          return a === 0 && b === 0 ? "×" : String((a || 1) * (b || 1));
        }),
        60,
        48,
      ),
  },
  {
    id: "hundred",
    name: "Hundred square",
    group: "Teach",
    draw: () =>
      Array.from({ length: 100 }, (_, i) =>
        area((i % 10) * 56, Math.floor(i / 10) * 56, 56, 56, {
          strokeColor: GREY,
          roundness: null,
          backgroundColor: "#ffffff",
          label: { text: String(i + 1), fontSize: 18, fontFamily: CLEAR, strokeColor: INK },
        }),
      ),
  },
];

export const BRANCH_COLORS = [Blue, Green, Orange, Pink, Purple, Yellow];
