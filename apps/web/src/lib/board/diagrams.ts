import type { Ink, Part } from "./lessons";

/**
 * Small drawings for math and physics that are slow to draw by hand: parts of a circuit, forces,
 * solids (D-095). Written like the lessons, as parts around 0, 0, and put on a board in one piece.
 */
export type Diagram = { id: string; name: string; parts: Part[] };
type Point = [number, number];

const line = (at: Point[], width = 3, color: Ink = "ink", dashed = false): Part => ({
  kind: "path",
  at,
  width,
  color,
  dashed,
});
const arrow = (from: Point, to: Point, color: Ink = "blue", width = 4): Part => ({
  kind: "path",
  at: [from, to],
  color,
  width,
  arrow: "end",
});
const label = (x: number, y: number, text: string, color: Ink = "ink", size = 24): Part => ({
  kind: "say",
  x,
  y: y - size * 0.62,
  text,
  size,
  color,
  middle: true,
});
const box = (x: number, y: number, width: number, height: number, fill = "#ffffff"): Part => ({
  kind: "box",
  x,
  y,
  width,
  height,
  fill,
});
const circle = (x: number, y: number, r: number, fill = "#ffffff"): Part => ({
  kind: "circle",
  x: x - r,
  y: y - r,
  size: 2 * r,
  fill,
});
const round = (n: number) => Math.round(n * 10) / 10;
/** Part of an ellipse, from one angle to another, in degrees against the clock. */
const arc = (x: number, y: number, rx: number, ry: number, from: number, to: number): Point[] =>
  Array.from({ length: 25 }, (_, i) => {
    const a = ((from + ((to - from) * i) / 24) * Math.PI) / 180;
    return [round(x + rx * Math.cos(a)), round(y - ry * Math.sin(a))];
  });
const along = (n: number, at: (t: number) => Point): Point[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const [x, y] = at(i / n);
    return [round(x), round(y)];
  });

/** A part of a circuit between two ends of wire. */
const wired = (from: number, to: number, ...parts: Part[]): Part[] => [
  line([
    [0, 0],
    [from, 0],
  ]),
  line([
    [to, 0],
    [180, 0],
  ]),
  ...parts,
];
const meter = (letter: string) => wired(60, 120, circle(90, 0, 30), label(90, 0, letter, "blue"));

const spring: Point[] = [
  [0, 0],
  [30, 0],
  ...Array.from({ length: 8 }, (_, i): Point => [40 + i * 18, i % 2 ? 24 : -24]),
  [176, 0],
  [206, 0],
];

export const DIAGRAMS: { name: string; items: Diagram[] }[] = [
  {
    name: "Circuits",
    items: [
      {
        id: "battery",
        name: "Battery",
        parts: wired(
          80,
          100,
          line(
            [
              [80, -34],
              [80, 34],
            ],
            4,
          ),
          line(
            [
              [100, -16],
              [100, 16],
            ],
            8,
          ),
          label(60, -34, "+", "red"),
          label(120, -34, "−", "blue"),
        ),
      },
      { id: "resistor", name: "Resistor", parts: wired(45, 135, box(45, -17, 90, 34)) },
      {
        id: "lamp",
        name: "Lamp",
        parts: wired(
          60,
          120,
          circle(90, 0, 30),
          line([
            [69, -21],
            [111, 21],
          ]),
          line([
            [69, 21],
            [111, -21],
          ]),
        ),
      },
      {
        id: "switch",
        name: "Switch",
        parts: wired(
          60,
          120,
          line(
            [
              [60, 0],
              [114, -34],
            ],
            4,
          ),
          circle(60, 0, 5, "#1e1e1e"),
          circle(120, 0, 5, "#1e1e1e"),
        ),
      },
      {
        id: "capacitor",
        name: "Capacitor",
        parts: wired(
          80,
          100,
          line(
            [
              [80, -32],
              [80, 32],
            ],
            5,
          ),
          line(
            [
              [100, -32],
              [100, 32],
            ],
            5,
          ),
        ),
      },
      { id: "ammeter", name: "Ammeter", parts: meter("A") },
      { id: "voltmeter", name: "Voltmeter", parts: meter("V") },
    ],
  },
  {
    name: "Forces and motion",
    items: [
      {
        id: "free-body",
        name: "Forces on a box",
        parts: [
          box(-50, -40, 100, 80, "#dbe7fd"),
          arrow([0, -40], [0, -130]),
          arrow([0, 40], [0, 130], "red"),
          arrow([50, 0], [150, 0], "green"),
          arrow([-50, 0], [-120, 0], "grey"),
          label(24, -112, "N", "blue"),
          label(26, 112, "W", "red"),
          label(132, -24, "F", "green"),
          label(-104, -24, "f", "grey"),
        ],
      },
      {
        id: "ramp",
        name: "Ramp",
        parts: [
          line(
            [
              [0, 0],
              [260, 0],
              [260, -150],
              [0, 0],
            ],
            4,
          ),
          {
            kind: "path",
            at: [
              [112, -64.6],
              [177.6, -102.5],
              [150.1, -150.1],
              [84.5, -112.2],
              [112, -64.6],
            ],
            width: 3,
          },
          line(arc(0, 0, 62, 62, 0, 30)),
          label(84, -20, "θ", "blue"),
        ],
      },
      {
        id: "spring",
        name: "Spring",
        parts: [
          line(
            [
              [0, -50],
              [0, 50],
            ],
            6,
          ),
          line(spring),
          box(206, -32, 64, 64, "#dbe7fd"),
          label(238, 0, "m"),
        ],
      },
      {
        id: "pulley",
        name: "Pulley",
        parts: [
          line(
            [
              [-60, -90],
              [60, -90],
            ],
            6,
          ),
          line([
            [0, -90],
            [0, 0],
          ]),
          line([
            [-44, 0],
            [-44, 90],
          ]),
          line([
            [44, 0],
            [44, 60],
          ]),
          circle(0, 0, 44),
          circle(0, 0, 5, "#1e1e1e"),
          box(-72, 90, 56, 56, "#dbe7fd"),
          box(22, 60, 44, 44, "#dbe7fd"),
        ],
      },
      {
        id: "pendulum",
        name: "Pendulum",
        parts: [
          line(
            [
              [-60, 0],
              [60, 0],
            ],
            6,
          ),
          line(
            [
              [0, 0],
              [0, 170],
            ],
            2,
            "grey",
            true,
          ),
          line([
            [0, 0],
            [85, 147],
          ]),
          circle(85, 147, 18, "#1d5bd6"),
          line(arc(0, 0, 64, 64, 270, 300)),
          label(24, 84, "θ", "blue"),
        ],
      },
      {
        id: "lens",
        name: "Lens",
        parts: [
          line(
            [
              [-160, 0],
              [160, 0],
            ],
            2,
            "grey",
            true,
          ),
          line([...arc(-90, 0, 120, 120, -41, 41), ...arc(90, 0, 120, 120, 139, 221)]),
          line(
            [
              [-160, -45],
              [0, -45],
              [150, 24],
            ],
            3,
            "blue",
          ),
          line(
            [
              [-160, 45],
              [0, 45],
              [150, -24],
            ],
            3,
            "blue",
          ),
          circle(98, 0, 5, "#c8302a"),
          label(98, 30, "F", "red"),
        ],
      },
      {
        id: "wave",
        name: "Wave",
        parts: [
          arrow([0, 0], [300, 0], "grey", 2),
          line(
            along(60, (t) => [t * 270, -48 * Math.sin(t * 4 * Math.PI)]),
            4,
            "blue",
          ),
        ],
      },
      {
        id: "atom",
        name: "Atom",
        parts: [
          line(arc(0, 0, 100, 36, 0, 360)),
          ...[60, 120].map((turn) =>
            line(
              arc(0, 0, 100, 36, 0, 360).map(([x, y]): Point => {
                const a = (turn * Math.PI) / 180;
                return [
                  round(x * Math.cos(a) - y * Math.sin(a)),
                  round(x * Math.sin(a) + y * Math.cos(a)),
                ];
              }),
            ),
          ),
          circle(0, 0, 14, "#c8302a"),
          circle(100, 0, 8, "#1d5bd6"),
          circle(-50, -86.6, 8, "#1d5bd6"),
          circle(-50, 86.6, 8, "#1d5bd6"),
        ],
      },
    ],
  },
  {
    name: "Geometry",
    items: [
      {
        id: "right-triangle",
        name: "Right triangle",
        parts: [
          line(
            [
              [0, 0],
              [220, 0],
              [220, -150],
              [0, 0],
            ],
            4,
          ),
          line([
            [198, 0],
            [198, -22],
            [220, -22],
          ]),
          label(110, 26, "a", "blue"),
          label(244, -75, "b", "blue"),
          label(96, -96, "c", "blue"),
        ],
      },
      {
        id: "angle",
        name: "Angle",
        parts: [
          line(
            [
              [170, -120],
              [0, 0],
              [200, 0],
            ],
            4,
          ),
          line(arc(0, 0, 64, 64, 0, 35.2)),
          label(90, -28, "θ", "blue"),
        ],
      },
      {
        id: "circle",
        name: "Circle",
        parts: [
          circle(0, 0, 100),
          line([
            [0, 0],
            [100, 0],
          ]),
          circle(0, 0, 5, "#1e1e1e"),
          label(50, -20, "r", "blue"),
        ],
      },
      {
        id: "axes",
        name: "Axes",
        parts: [
          arrow([-130, 0], [140, 0], "ink", 3),
          arrow([0, 120], [0, -130], "ink", 3),
          label(134, 26, "x"),
          label(24, -122, "y"),
        ],
      },
      {
        id: "number-line",
        name: "Number line",
        parts: [
          { ...arrow([-240, 0], [240, 0], "ink", 3), arrow: "both" } as Part,
          ...Array.from({ length: 11 }, (_, i) => i - 5).flatMap((n) => [
            line([
              [n * 40, -9],
              [n * 40, 9],
            ]),
            label(n * 40, 30, n < 0 ? `−${-n}` : `${n}`, "ink", 20),
          ]),
        ],
      },
      {
        id: "cube",
        name: "Cube",
        parts: [
          line([
            [0, 0],
            [130, 0],
            [130, 130],
            [0, 130],
            [0, 0],
            [50, -44],
            [180, -44],
            [180, 86],
            [130, 130],
          ]),
          line([
            [130, 0],
            [180, -44],
          ]),
          line(
            [
              [50, -44],
              [50, 86],
              [180, 86],
            ],
            2,
            "grey",
            true,
          ),
          line(
            [
              [50, 86],
              [0, 130],
            ],
            2,
            "grey",
            true,
          ),
        ],
      },
      {
        id: "cylinder",
        name: "Cylinder",
        parts: [
          line([...arc(0, 0, 70, 22, 0, 360)]),
          line([[-70, 0], ...arc(0, 150, 70, 22, 180, 360), [70, 0]]),
          line(arc(0, 150, 70, 22, 0, 180), 2, "grey", true),
        ],
      },
      {
        id: "cone",
        name: "Cone",
        parts: [
          line([[0, -170], ...arc(0, 0, 76, 24, 180, 360), [0, -170]]),
          line(arc(0, 0, 76, 24, 0, 180), 2, "grey", true),
          line(
            [
              [0, -170],
              [0, 0],
              [76, 0],
            ],
            2,
            "blue",
            true,
          ),
          label(-18, -70, "h", "blue"),
          label(36, 40, "r", "blue"),
        ],
      },
      {
        id: "sphere",
        name: "Sphere",
        parts: [
          circle(0, 0, 90),
          line(arc(0, 0, 90, 28, 180, 360)),
          line(arc(0, 0, 90, 28, 0, 180), 2, "grey", true),
          line([
            [0, 0],
            [90, 0],
          ]),
          label(44, -20, "r", "blue"),
        ],
      },
    ],
  },
];

/** Where a drawing begins and how large it is. Words count with a guess of their size. */
export function extent(parts: readonly Part[]) {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const p of parts) {
    if (p.kind === "path") {
      for (const [x, y] of p.at) {
        xs.push(x);
        ys.push(y);
      }
    } else if (p.kind === "box") {
      xs.push(p.x, p.x + p.width);
      ys.push(p.y, p.y + p.height);
    } else if (p.kind === "circle") {
      xs.push(p.x, p.x + p.size);
      ys.push(p.y, p.y + p.size);
    } else if (p.kind === "say") {
      const size = p.size ?? 28;
      const half = (p.text.length * size * 0.6) / 2;
      xs.push(p.x - half, p.x + half);
      ys.push(p.y, p.y + size * 1.25);
    }
  }
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

/** The same drawing, larger or smaller and somewhere else. */
export function placed(parts: readonly Part[], by: number, dx: number, dy: number): Part[] {
  const x = (n: number) => n * by + dx;
  const y = (n: number) => n * by + dy;
  return parts.map((p): Part => {
    switch (p.kind) {
      case "path":
        return {
          ...p,
          at: p.at.map(([a, b]): Point => [x(a), y(b)]),
          width: (p.width ?? 3) * by,
        };
      case "box":
        return { ...p, x: x(p.x), y: y(p.y), width: p.width * by, height: p.height * by };
      case "circle":
        return { ...p, x: x(p.x), y: y(p.y), size: p.size * by };
      case "say":
        return { ...p, x: x(p.x), y: y(p.y), size: (p.size ?? 28) * by };
      default:
        return p;
    }
  });
}
