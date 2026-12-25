/**
 * Ready-made lessons: whole whiteboards to teach from on the first day (D-095). Only what stands
 * where is written here, so that the list can be shown without the drawing library. They become
 * things on a board in components/board/tools/lesson.ts.
 */
export type Part =
  /** Words. `y` is the top. `middle`: around x instead of from it. */
  | {
      kind: "say";
      x: number;
      y: number;
      text: string;
      size?: number;
      color?: Ink;
      middle?: boolean;
    }
  /** `y` is the middle, so that a formula stands on the line of the words beside it. */
  | { kind: "formula"; x: number; y: number; text: string; scale?: number; color?: Ink }
  | { kind: "graph"; x: number; y: number; size: number; curves: string[]; reach: number }
  | {
      kind: "path";
      at: [number, number][];
      color?: Ink;
      width?: number;
      arrow?: "end" | "both";
      dashed?: boolean;
      curved?: boolean;
    }
  | {
      kind: "box";
      x: number;
      y: number;
      width: number;
      height: number;
      fill?: string;
      edge?: Ink;
      round?: boolean;
    }
  | { kind: "circle"; x: number; y: number; size: number; fill?: string; edge?: Ink }
  /** An answer under a cover, which "Show" takes away. */
  | { kind: "answer"; x: number; y: number; width: number; text: string; formula?: boolean };
export type Ink = "ink" | "grey" | "blue" | "red" | "green";
export type Slide = { title: string; parts: Part[] };
export type Lesson = { id: string; name: string; subject: "Math" | "Physics"; slides: Slide[] };

export const SLIDE = { width: 1280, height: 720 };

const say = (x: number, y: number, text: string, size = 28, color: Ink = "ink"): Part => ({
  kind: "say",
  x,
  y,
  text,
  size,
  color,
});
const label = (x: number, y: number, text: string, color: Ink = "ink", size = 26): Part => ({
  kind: "say",
  x,
  y,
  text,
  size,
  color,
  middle: true,
});
const formula = (x: number, y: number, text: string, scale = 1.4, color: Ink = "ink"): Part => ({
  kind: "formula",
  x,
  y,
  text,
  scale,
  color,
});
const arrow = (
  x: number,
  y: number,
  dx: number,
  dy: number,
  color: Ink = "blue",
  width = 5,
): Part => ({
  kind: "path",
  at: [
    [x, y],
    [x + dx, y + dy],
  ],
  color,
  width,
  arrow: "end",
});
const path = (
  at: [number, number][],
  more: Partial<Extract<Part, { kind: "path" }>> = {},
): Part => ({
  kind: "path",
  at,
  color: "ink",
  width: 3,
  ...more,
});

/** What each letter means, in two even columns. */
const letters = (x: number, y: number, rows: [string, string][]): Part[] => [
  say(x, y, rows.map((r) => r[0]).join("\n"), 26, "blue"),
  say(x + 44, y, rows.map((r) => r[1]).join("\n"), 26),
];

/** Three questions, each with its answer under a cover. */
const tryIt = (asks: [question: string, answer: string, formula?: boolean][]): Slide => ({
  title: "Try it",
  parts: asks.flatMap(([q, a, isFormula], i) => [
    say(64, 190 + i * 170, `${i + 1}.  ${q}`, 32),
    {
      kind: "answer",
      x: 860,
      y: 164 + i * 170,
      width: 340,
      text: a,
      formula: isFormula ?? true,
    } as Part,
  ]),
});

/** Steps under each other: what is done, and beside it how it looks. */
const steps = (rows: [string, string][], top = 270, x = 300, gap = 110): Part[] =>
  rows.flatMap(([what, how], i) => [
    say(64, top + i * gap - 18, what, 26, "grey"),
    formula(x, top + i * gap, how),
  ]);

function triangle(x: number, y: number, w: number, h: number): Part[] {
  return [
    path(
      [
        [x, y],
        [x + w, y],
        [x + w, y - h],
        [x, y],
      ],
      { width: 4 },
    ),
    path(
      [
        [x + w - 28, y],
        [x + w - 28, y - 28],
        [x + w, y - 28],
      ],
      { width: 2, color: "grey" },
    ),
  ];
}

const parts = (n: number, filled: number, y: number, name: string): Part[] => [
  ...Array.from({ length: n }, (_, i): Part => ({
    kind: "box",
    x: 64 + (i * 720) / n,
    y,
    width: 720 / n,
    height: 90,
    fill: i < filled ? "#a5c4fb" : "#ffffff",
    edge: "ink",
  })),
  formula(830, y + 45, name),
];

/** A battery at the bottom, resistors on top, and the way around. */
function circuit(resistors: string[], volts: string): Part[] {
  const [l, r, t, b] = [700, 1180, 250, 560];
  const gap = (r - l) / (resistors.length + 1);
  const half = 62;
  const xs = resistors.map((_, i) => l + gap * (i + 1));
  const wire: Part[] = [];
  let from = l;
  for (const x of xs) {
    wire.push(
      path([
        [from, t],
        [x - half, t],
      ]),
    );
    from = x + half;
  }
  const mid = (l + r) / 2;
  return [
    ...wire,
    path([
      [from, t],
      [r, t],
      [r, b],
      [mid + 12, b],
    ]),
    path([
      [mid - 12, b],
      [l, b],
      [l, t],
    ]),
    path([
      [mid - 12, b - 38],
      [mid - 12, b + 38],
    ]),
    path(
      [
        [mid + 12, b - 20],
        [mid + 12, b + 20],
      ],
      { width: 7 },
    ),
    label(mid, b + 46, volts),
    ...xs.flatMap((x, i): Part[] => [
      {
        kind: "box",
        x: x - half,
        y: t - 24,
        width: 2 * half,
        height: 48,
        fill: "#ffffff",
        edge: "ink",
      },
      label(x, t - 72, resistors[i]!),
    ]),
    // From the long plate, which is plus, around to the short one.
    arrow(l + 34, b - 60, 0, -130, "blue", 4),
    formula(l + 54, b - 125, "I", 1.4, "blue"),
  ];
}

const sine = (
  x: number,
  y: number,
  long: number,
  high: number,
  turns: number,
): [number, number][] =>
  Array.from({ length: turns * 16 + 1 }, (_, i) => [
    Math.round(x + (i / 16) * long),
    Math.round((y - high * Math.sin((i / 16) * 2 * Math.PI)) * 10) / 10,
  ]);

/** The curve that shows an angle, from the right and against the clock. */
const turn = (x: number, y: number, r: number, degrees: number): [number, number][] =>
  Array.from({ length: 9 }, (_, i) => {
    const a = ((i / 8) * degrees * Math.PI) / 180;
    return [Math.round(x + r * Math.cos(a)), Math.round(y - r * Math.sin(a))];
  });

/** The way of something thrown: up to a height and down again. */
const flight = (x: number, y: number, far: number, high: number): [number, number][] =>
  Array.from({ length: 25 }, (_, i) => {
    const t = i / 24;
    return [Math.round(x + t * far), Math.round(y - 4 * high * t * (1 - t))];
  });

export const LESSONS: readonly Lesson[] = [
  {
    id: "straight-lines",
    name: "Straight lines",
    subject: "Math",
    slides: [
      {
        title: "Straight lines",
        parts: [
          formula(64, 250, "y = m x + c", 2.4, "blue"),
          formula(64, 390, "m"),
          say(124, 372, "how steep the line is"),
          formula(64, 460, "c"),
          say(124, 442, "where it crosses the y-axis"),
          { kind: "graph", x: 720, y: 130, size: 500, curves: ["2x + 1"], reach: 5 },
        ],
      },
      {
        title: "Example",
        parts: [
          say(64, 150, "Find the line through (0, 1) and (2, 5)."),
          ...steps([
            ["How steep", "m = (5 - 1)/(2 - 0) = 2"],
            ["Crosses at", "c = 1"],
            ["The line", "y = 2x + 1"],
          ]),
          { kind: "graph", x: 720, y: 170, size: 460, curves: ["2x + 1"], reach: 5 },
        ],
      },
      tryIt([
        ["How steep is y = 3x − 2?", "m = 3"],
        ["Where does y = 3x − 2 cross the y-axis?", "y = -2"],
        ["Which is steeper: y = 4x or y = x + 9?", "y = 4x"],
      ]),
      {
        title: "Draw them",
        parts: [
          formula(64, 230, "y = x + 2"),
          formula(64, 330, "y = -x + 2"),
          say(64, 420, "Where do they meet?"),
          { kind: "graph", x: 640, y: 90, size: 580, curves: [], reach: 5 },
        ],
      },
    ],
  },
  {
    id: "quadratic-equations",
    name: "Quadratic equations",
    subject: "Math",
    slides: [
      {
        title: "Quadratic equations",
        parts: [
          formula(64, 240, "a x^2 + b x + c = 0", 2, "blue"),
          say(64, 350, "The solutions are where the\ncurve crosses the x-axis."),
          say(64, 480, "There can be two, one or none."),
          { kind: "graph", x: 720, y: 130, size: 500, curves: ["x^2 - 4"], reach: 5 },
        ],
      },
      {
        title: "Two brackets",
        parts: [
          formula(64, 200, "x^2 - 5x + 6 = 0", 1.7),
          say(64, 270, "Which two numbers give 6 when multiplied and −5 when added?"),
          formula(64, 385, "(-2) * (-3) = 6", 1.4, "blue"),
          formula(560, 385, "(-2) + (-3) = -5", 1.4, "blue"),
          formula(64, 500, "(x - 2)(x - 3) = 0", 1.7),
          formula(64, 610, "x = 2", 1.7),
          say(230, 592, "or"),
          formula(300, 610, "x = 3", 1.7),
        ],
      },
      {
        title: "The formula",
        parts: [
          formula(64, 220, "x = (-b +- sqrt(b^2 - 4 a c))/(2a)", 1.7, "blue"),
          say(64, 330, "Example"),
          formula(230, 350, "x^2 + 3x - 4 = 0"),
          formula(64, 460, "x = (-3 +- sqrt(9 + 16))/2 = (-3 +- 5)/2", 1.5),
          formula(64, 600, "x = 1", 1.6),
          say(230, 582, "or"),
          formula(300, 600, "x = -4", 1.6),
        ],
      },
      tryIt([
        ["x² − 7x + 12 = 0", "x = 3, x = 4"],
        ["x² − 9 = 0", "x = 3, x = -3"],
        ["x² + 2x + 1 = 0", "x = -1"],
      ]),
    ],
  },
  {
    id: "right-triangles",
    name: "Right triangles",
    subject: "Math",
    slides: [
      {
        title: "Pythagoras",
        parts: [
          formula(64, 250, "a^2 + b^2 = c^2", 2.4, "blue"),
          say(64, 370, "c is the longest side.\nIt is across from the right angle."),
          ...triangle(720, 560, 400, 300),
          label(920, 580, "a"),
          label(1150, 392, "b"),
          label(895, 368, "c", "blue"),
        ],
      },
      {
        title: "Example",
        parts: [
          say(64, 150, "How long is c?"),
          formula(64, 270, "c^2 = 5^2 + 12^2"),
          formula(64, 370, "c^2 = 25 + 144 = 169"),
          formula(64, 470, "c = sqrt(169) = 13", 1.6, "blue"),
          ...triangle(720, 520, 456, 190),
          label(948, 540, "12"),
          label(1210, 408, "5"),
          label(930, 378, "c", "blue"),
        ],
      },
      {
        title: "Sine, cosine, tangent",
        parts: [
          formula(64, 230, "\\sin A = \\frac{\\text{opposite}}{\\text{hypotenuse}}", 1.4),
          formula(64, 380, "\\cos A = \\frac{\\text{adjacent}}{\\text{hypotenuse}}", 1.4),
          formula(64, 530, "\\tan A = \\frac{\\text{opposite}}{\\text{adjacent}}", 1.4),
          ...triangle(720, 520, 400, 280),
          label(790, 478, "A", "blue"),
          label(920, 540, "adjacent"),
          label(1192, 366, "opposite"),
          label(850, 336, "hypotenuse"),
        ],
      },
      tryIt([
        ["Short sides 6 and 8. The longest side?", "10"],
        ["Longest side 13, one side 5. The other side?", "12"],
        ["Opposite 3, hypotenuse 5. What is sin A?", "3/5 = 0.6"],
      ]),
    ],
  },
  {
    id: "adding-fractions",
    name: "Adding fractions",
    subject: "Math",
    slides: [
      {
        title: "Adding fractions",
        parts: [
          ...parts(2, 1, 170, "1/2"),
          ...parts(4, 1, 310, "1/4"),
          ...parts(4, 3, 490, "1/2 + 1/4 = 3/4"),
        ],
      },
      {
        title: "Example",
        parts: [
          formula(64, 210, "2/3 + 1/4", 1.9),
          ...steps(
            [
              ["Same bottom number", "2/3 = 8/12"],
              ["", "1/4 = 3/12"],
              ["Add the top numbers", "8/12 + 3/12 = 11/12"],
            ],
            350,
            420,
            130,
          ),
        ],
      },
      tryIt([
        ["One third plus one sixth", "1/2"],
        ["One half plus one third", "5/6"],
        ["Three quarters minus one half", "1/4"],
      ]),
    ],
  },
  {
    id: "trigonometry",
    name: "Sine and cosine",
    subject: "Math",
    slides: [
      {
        title: "Sine, cosine and tangent",
        parts: [
          formula(
            64,
            220,
            "\\sin\\theta = \\frac{\\text{opposite}}{\\text{hypotenuse}}",
            1.7,
            "blue",
          ),
          formula(
            64,
            370,
            "\\cos\\theta = \\frac{\\text{adjacent}}{\\text{hypotenuse}}",
            1.7,
            "blue",
          ),
          formula(
            64,
            520,
            "\\tan\\theta = \\frac{\\text{opposite}}{\\text{adjacent}}",
            1.7,
            "blue",
          ),
          ...triangle(700, 540, 380, 280),
          path(turn(700, 540, 86, 36.4), { color: "blue" }),
          label(806, 492, "θ", "blue"),
          label(890, 562, "adjacent"),
          label(1160, 384, "opposite"),
          label(810, 340, "hypotenuse"),
        ],
      },
      {
        title: "Example",
        parts: [
          say(64, 150, "The hypotenuse is 10 cm and the angle is 30°. Find the opposite side."),
          ...steps([
            ["We know", "\\sin 30^\\circ = \\frac{x}{10}"],
            ["So", "x = 10 \\times \\sin 30^\\circ"],
            ["", "x = 10 \\times 0.5 = 5 \\text{ cm}"],
          ]),
          ...triangle(760, 560, 346, 200),
          path(turn(760, 560, 86, 30), { color: "blue" }),
          label(876, 518, "30°", "blue"),
          label(890, 400, "10 cm"),
          label(1140, 444, "x", "blue"),
        ],
      },
      {
        title: "Values to know",
        parts: [
          ...["0^\\circ", "30^\\circ", "45^\\circ", "60^\\circ", "90^\\circ"].map((a, i) =>
            formula(330 + i * 180, 220, a, 1.5, "blue"),
          ),
          formula(64, 350, "\\sin\\theta", 1.5),
          ...["0", "\\frac{1}{2}", "\\frac{\\sqrt{2}}{2}", "\\frac{\\sqrt{3}}{2}", "1"].map(
            (v, i) => formula(330 + i * 180, 350, v, 1.5),
          ),
          formula(64, 490, "\\cos\\theta", 1.5),
          ...["1", "\\frac{\\sqrt{3}}{2}", "\\frac{\\sqrt{2}}{2}", "\\frac{1}{2}", "0"].map(
            (v, i) => formula(330 + i * 180, 490, v, 1.5),
          ),
          path(
            [
              [64, 280],
              [1200, 280],
            ],
            { color: "grey", width: 2 },
          ),
        ],
      },
      tryIt([
        ["Opposite 3, hypotenuse 5. What is sin θ?", "\\frac{3}{5}"],
        ["Hypotenuse 8, angle 60°. The adjacent side?", "8 \\times 0.5 = 4"],
        ["tan θ = 1. How large is θ?", "45^\\circ"],
      ]),
    ],
  },
  {
    id: "percentages",
    name: "Percentages",
    subject: "Math",
    slides: [
      {
        title: "Percentages",
        parts: [
          formula(64, 200, "30\\% = \\frac{30}{100} = 0.3", 2, "blue"),
          ...parts(10, 3, 300, "30\\%"),
          say(64, 470, "Percent means out of a hundred."),
          say(64, 540, "30% of 80"),
          formula(300, 560, "0.3 \\times 80 = 24", 1.5),
        ],
      },
      {
        title: "More and less",
        parts: [
          say(64, 190, "20% more", 32),
          formula(330, 210, "100\\% + 20\\% = 120\\%", 1.5),
          formula(860, 210, "\\times 1.2", 1.8, "blue"),
          say(64, 310, "20% less", 32),
          formula(330, 330, "100\\% - 20\\% = 80\\%", 1.5),
          formula(860, 330, "\\times 0.8", 1.8, "blue"),
          say(64, 460, "A coat costs $50. Today it is 20% less."),
          formula(64, 580, "50 \\times 0.8 = 40", 1.8),
          say(440, 562, "It costs $40."),
        ],
      },
      tryIt([
        ["10% of 250", "25"],
        ["$60, and 25% less. The new price?", "60 \\times 0.75 = 45"],
        ["From 40 to 50. How many percent more?", "\\frac{10}{40} = 25\\%"],
      ]),
    ],
  },
  {
    id: "motion",
    name: "Speed and acceleration",
    subject: "Physics",
    slides: [
      {
        title: "Speed and acceleration",
        parts: [
          formula(64, 220, "v = u + a t", 2.2, "blue"),
          formula(64, 350, "s = u t + 1/2 a t^2", 1.8, "blue"),
          ...letters(64, 440, [
            ["u", "speed at the start (m/s)"],
            ["v", "speed at the end (m/s)"],
            ["a", "acceleration (m/s²)"],
            ["t", "time (s)"],
            ["s", "distance (m)"],
          ]),
          path(
            [
              [740, 560],
              [740, 160],
            ],
            { arrow: "end" },
          ),
          path(
            [
              [740, 560],
              [1200, 560],
            ],
            { arrow: "end" },
          ),
          path(
            [
              [740, 480],
              [1130, 230],
            ],
            { color: "blue", width: 5 },
          ),
          label(700, 160, "v"),
          label(1190, 580, "t"),
          label(708, 466, "u"),
          label(950, 610, "The slope is the acceleration.", "grey", 24),
        ],
      },
      {
        title: "Example",
        parts: [
          say(64, 150, "A car starts from rest and accelerates at 2 m/s² for 5 s."),
          ...steps([
            ["We know", "u = 0, a = 2, t = 5"],
            ["Speed", "v = 0 + 2 \\times 5 = 10 \\text{ m/s}"],
            ["Distance", "s = \\frac{1}{2} \\times 2 \\times 5^2 = 25 \\text{ m}"],
          ]),
          {
            kind: "box",
            x: 900,
            y: 520,
            width: 150,
            height: 44,
            fill: "#a5c4fb",
            edge: "ink",
            round: true,
          },
          {
            kind: "box",
            x: 930,
            y: 484,
            width: 84,
            height: 36,
            fill: "#ffffff",
            edge: "ink",
            round: true,
          },
          { kind: "circle", x: 918, y: 546, size: 36, fill: "#ffffff", edge: "ink" },
          { kind: "circle", x: 998, y: 546, size: 36, fill: "#ffffff", edge: "ink" },
          path(
            [
              [820, 582],
              [1210, 582],
            ],
            { color: "grey" },
          ),
          arrow(1066, 540, 110, 0),
          label(1120, 494, "a", "blue"),
        ],
      },
      tryIt([
        ["u = 4 m/s, a = 3 m/s², t = 2 s. Find v.", "10 \\text{ m/s}"],
        ["The same numbers. How far does it go?", "14 \\text{ m}"],
        ["From 20 m/s to rest in 4 s. Find a.", "-5 \\text{ m/s}^2"],
      ]),
    ],
  },
  {
    id: "forces",
    name: "Forces",
    subject: "Physics",
    slides: [
      {
        title: "Forces",
        parts: [
          formula(64, 230, "F = m a", 2.6, "blue"),
          ...letters(64, 350, [
            ["F", "total force (N)"],
            ["m", "mass (kg)"],
            ["a", "acceleration (m/s²)"],
          ]),
          say(64, 520, "No total force: the speed\nstays the same.", 28, "grey"),
          path(
            [
              [680, 500],
              [1220, 500],
            ],
            { color: "grey" },
          ),
          { kind: "box", x: 870, y: 380, width: 160, height: 120, fill: "#ffffff", edge: "ink" },
          arrow(950, 380, 0, -160),
          arrow(950, 500, 0, 150, "red"),
          arrow(1030, 440, 170, 0, "green"),
          arrow(870, 470, -110, 0, "grey"),
          label(1040, 220, "normal force", "blue"),
          label(1014, 610, "weight", "red"),
          label(1130, 390, "push", "green"),
          label(790, 420, "friction", "grey"),
        ],
      },
      {
        title: "Example",
        parts: [
          say(64, 150, "You push a 4 kg box with 30 N. Friction is 10 N."),
          ...steps([
            ["Total force", "F = 30 - 10 = 20 \\text{ N}"],
            ["Acceleration", "a = \\frac{F}{m} = \\frac{20}{4}"],
            ["", "a = 5 \\text{ m/s}^2"],
          ]),
          path(
            [
              [720, 480],
              [1230, 480],
            ],
            { color: "grey" },
          ),
          { kind: "box", x: 900, y: 370, width: 140, height: 110, fill: "#ffffff", edge: "ink" },
          label(970, 408, "4 kg"),
          arrow(1040, 425, 170, 0, "green"),
          arrow(900, 455, -80, 0, "grey"),
          label(1130, 372, "30 N", "green"),
          label(850, 398, "10 N", "grey"),
        ],
      },
      tryIt([
        ["10 N on 2 kg. What is the acceleration?", "5 \\text{ m/s}^2"],
        ["The weight of 3 kg on Earth (9.8 N/kg)?", "29.4 \\text{ N}"],
        ["20 N left, 20 N right. The acceleration?", "0"],
      ]),
      {
        title: "Draw the forces",
        parts: [
          say(64, 150, "The box slides down. Draw every force on it."),
          path(
            [
              [300, 620],
              [980, 620],
              [980, 270],
              [300, 620],
            ],
            { width: 4 },
          ),
          path(
            [
              [600, 466],
              [726, 401],
              [673, 298],
              [547, 363],
              [600, 466],
            ],
            { width: 4, color: "blue" },
          ),
        ],
      },
    ],
  },
  {
    id: "energy",
    name: "Energy",
    subject: "Physics",
    slides: [
      {
        title: "Kinetic and potential energy",
        parts: [
          formula(64, 220, "E_k = \\frac{1}{2} m v^2", 2, "blue"),
          formula(64, 350, "E_p = m g h", 2, "blue"),
          ...letters(64, 430, [
            ["m", "mass (kg)"],
            ["v", "speed (m/s)"],
            ["g", "9.8 m/s² on Earth"],
            ["h", "height (m)"],
          ]),
          path(
            [
              [700, 600],
              [1200, 600],
            ],
            { color: "grey" },
          ),
          { kind: "circle", x: 800, y: 180, size: 60, fill: "#a5c4fb", edge: "ink" },
          { kind: "circle", x: 800, y: 540, size: 60, fill: "#a5c4fb", edge: "ink" },
          arrow(830, 270, 0, 240, "red"),
          path(
            [
              [740, 240],
              [740, 600],
            ],
            { arrow: "both", color: "grey" },
          ),
          label(712, 402, "h"),
          say(900, 192, "all potential", 26, "grey"),
          say(900, 552, "all kinetic", 26, "grey"),
        ],
      },
      {
        title: "Example",
        parts: [
          say(64, 150, "A 2 kg ball falls from 5 m. How fast is it at the ground?"),
          ...steps([
            ["At the top", "E_p = 2 \\times 9.8 \\times 5 = 98 \\text{ J}"],
            ["At the ground", "\\frac{1}{2} \\times 2 \\times v^2 = 98"],
            ["Speed", "v = \\sqrt{98} \\approx 9.9 \\text{ m/s}"],
          ]),
          say(64, 600, "Without air resistance no energy is lost.", 26, "grey"),
        ],
      },
      tryIt([
        ["3 kg moves at 4 m/s. The kinetic energy?", "24 \\text{ J}"],
        ["2 kg is lifted 10 m. The potential energy?", "196 \\text{ J}"],
        ["Twice the speed. The kinetic energy is…", "4 times as large", false],
      ]),
    ],
  },
  {
    id: "projectiles",
    name: "Projectiles",
    subject: "Physics",
    slides: [
      {
        title: "Projectiles",
        parts: [
          say(64, 170, "Sideways, the speed stays the same."),
          formula(64, 260, "x = v_x t", 1.8, "blue"),
          say(64, 350, "Up and down, gravity pulls."),
          formula(64, 450, "y = v_y t - \\frac{1}{2} g t^2", 1.8, "blue"),
          path(
            [
              [660, 560],
              [1220, 560],
            ],
            { color: "grey" },
          ),
          path(flight(700, 560, 480, 300), { dashed: true, width: 4 }),
          arrow(700, 560, 120, 0, "green"),
          arrow(700, 560, 0, -170, "red"),
          formula(776, 606, "v_x", 1.3, "green"),
          formula(714, 396, "v_y", 1.3, "red"),
          { kind: "circle", x: 926, y: 246, size: 28, fill: "#1d5bd6", edge: "blue" },
          arrow(940, 274, 0, 110, "red"),
          say(956, 320, "g", 26, "red"),
        ],
      },
      {
        title: "Example",
        parts: [
          say(64, 150, "A ball leaves a 20 m high roof sideways at 15 m/s. Take g = 10 m/s²."),
          ...steps([
            ["Down", "20 = \\frac{1}{2} \\times 10 \\times t^2"],
            ["Time", "t = 2 \\text{ s}"],
            ["Sideways", "x = 15 \\times 2 = 30 \\text{ m}"],
          ]),
          {
            kind: "box",
            x: 740,
            y: 280,
            width: 120,
            height: 320,
            fill: "#dbe7fd",
            edge: "ink",
          },
          path(
            [
              [700, 600],
              [1220, 600],
            ],
            { color: "grey" },
          ),
          path(
            Array.from({ length: 13 }, (_, i): [number, number] => [
              860 + (i / 12) * 300,
              Math.round(280 + (i / 12) ** 2 * 320),
            ]),
            { dashed: true, width: 4 },
          ),
          arrow(860, 280, 120, 0, "green"),
          label(930, 226, "15 m/s", "green"),
          label(800, 420, "20 m"),
        ],
      },
      tryIt([
        ["Sideways at 8 m/s, it falls for 3 s. How far?", "24 \\text{ m}"],
        ["Dropped from 45 m, g = 10 m/s². The time?", "3 \\text{ s}"],
        ["Up at 20 m/s, g = 10 m/s². Time to the top?", "2 \\text{ s}"],
      ]),
    ],
  },
  {
    id: "circuits",
    name: "Electric circuits",
    subject: "Physics",
    slides: [
      {
        title: "Ohm's law",
        parts: [
          formula(64, 230, "V = I R", 2.6, "blue"),
          ...letters(64, 350, [
            ["V", "voltage, in volts (V)"],
            ["I", "current, in amperes (A)"],
            ["R", "resistance, in ohms (Ω)"],
          ]),
          ...circuit(["R"], "V"),
        ],
      },
      {
        title: "Example",
        parts: [
          say(64, 150, "How much current flows?"),
          formula(64, 280, "I = V/R", 1.7),
          formula(64, 410, "I = \\frac{12}{4} = 3 \\text{ A}", 1.7, "blue"),
          ...circuit(["4 Ω"], "12 V"),
        ],
      },
      {
        title: "Resistors in series",
        parts: [
          formula(64, 230, "R = R_1 + R_2", 1.8, "blue"),
          formula(64, 350, "R = 2 + 4 = 6 \\Omega", 1.5),
          formula(64, 470, "I = \\frac{12}{6} = 2 \\text{ A}", 1.5),
          ...circuit(["2 Ω", "4 Ω"], "12 V"),
        ],
      },
      tryIt([
        ["9 V and 3 A. What is the resistance?", "3 \\Omega"],
        ["10 Ω and 20 Ω in series. Together?", "30 \\Omega"],
        ["6 V across 12 Ω. What is the current?", "0.5 \\text{ A}"],
      ]),
    ],
  },
  {
    id: "waves",
    name: "Waves",
    subject: "Physics",
    slides: [
      {
        title: "Waves",
        parts: [
          formula(64, 200, "v = f lambda", 2.2, "blue"),
          ...letters(440, 146, [
            ["v", "speed (m/s)"],
            ["f", "frequency (Hz)"],
            ["λ", "wavelength (m)"],
          ]),
          path(
            [
              [64, 480],
              [1210, 480],
            ],
            { color: "grey", width: 2 },
          ),
          path(sine(90, 480, 360, 120, 3), { color: "blue", width: 5, curved: true }),
          path(
            [
              [180, 330],
              [540, 330],
            ],
            { arrow: "both", color: "ink" },
          ),
          label(360, 284, "wavelength"),
          path(
            [
              [900, 480],
              [900, 366],
            ],
            { arrow: "both", color: "red" },
          ),
          label(900, 316, "amplitude", "red"),
        ],
      },
      {
        title: "Example",
        parts: [
          say(64, 150, "A wave has a frequency of 50 Hz and a wavelength of 6 m."),
          ...steps([
            ["We know", "f = 50, \\quad \\lambda = 6"],
            ["Speed", "v = f \\lambda = 50 \\times 6"],
            ["", "v = 300 \\text{ m/s}"],
          ]),
          path(sine(760, 450, 200, 70, 2), { color: "blue", width: 5, curved: true }),
        ],
      },
      tryIt([
        ["Sound: 340 m/s at 170 Hz. The wavelength?", "2 \\text{ m}"],
        ["50 waves pass each second. Time for one?", "0.02 \\text{ s}"],
        ["Same speed, twice the frequency. Wavelength?", "half as long", false],
      ]),
    ],
  },
];

export const lessonOf = (id: unknown) => LESSONS.find((l) => l.id === id);
