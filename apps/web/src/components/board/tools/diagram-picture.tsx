import { extent } from "@/lib/board/diagrams";
import type { Ink, Part } from "@/lib/board/lessons";

/** The inks of a lesson, as they look on paper. */
const INKS: Record<Ink, string> = {
  ink: "#1e1e1e",
  grey: "#5b616c",
  blue: "#1d5bd6",
  red: "#c8302a",
  green: "#0f7b5f",
};

/** A small picture of a drawing, made from the same parts as the drawing itself. */
export function DiagramPicture({ parts }: { parts: readonly Part[] }) {
  const { x, y, width, height } = extent(parts);
  // Every picture at about the same strength, so that a small one is not coarse beside a large one.
  const size = Math.max(width, height * 1.35, 190);
  const tall = size / 1.35;
  const thick = size / 190;
  return (
    <svg
      aria-hidden="true"
      viewBox={`${x + width / 2 - size * 0.56} ${y + height / 2 - tall * 0.56} ${size * 1.12} ${tall * 1.12}`}
      className="aspect-[1.35] w-full rounded-md border border-border bg-white"
      fill="none"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {parts.map((p, i) => {
        if (p.kind === "path") {
          const color = INKS[p.color ?? "ink"];
          const [end, before] = [p.at.at(-1)!, p.at.at(-2)!];
          return (
            <g key={i} stroke={color} strokeWidth={(p.width ?? 3) * thick * 0.7}>
              <polyline
                points={p.at.join(" ")}
                strokeDasharray={p.dashed ? `${8 * thick} ${7 * thick}` : undefined}
              />
              {p.arrow ? <Head at={end} from={before} size={11 * thick} color={color} /> : null}
              {p.arrow === "both" ? (
                <Head at={p.at[0]!} from={p.at[1]!} size={11 * thick} color={color} />
              ) : null}
            </g>
          );
        }
        if (p.kind === "say") {
          return (
            <text
              key={i}
              x={p.x}
              y={p.y + (p.size ?? 28) * 0.95}
              fontSize={p.size ?? 28}
              fill={INKS[p.color ?? "ink"]}
              textAnchor="middle"
            >
              {p.text}
            </text>
          );
        }
        const look = {
          fill: "fill" in p ? p.fill : undefined,
          stroke: INKS.ink,
          strokeWidth: 3 * thick * 0.7,
        };
        if (p.kind === "box")
          return <rect key={i} x={p.x} y={p.y} width={p.width} height={p.height} {...look} />;
        if (p.kind === "circle") {
          const r = p.size / 2;
          return <circle key={i} cx={p.x + r} cy={p.y + r} r={r} {...look} />;
        }
        return null;
      })}
    </svg>
  );
}

function Head(props: {
  at: [number, number];
  from: [number, number];
  size: number;
  color: string;
}) {
  const { at, from, size, color } = props;
  const turn = Math.atan2(at[1] - from[1], at[0] - from[0]);
  const corner = (by: number) =>
    `${at[0] - size * Math.cos(turn + by)},${at[1] - size * Math.sin(turn + by)}`;
  return <polygon points={`${at.join(",")} ${corner(0.5)} ${corner(-0.5)}`} fill={color} />;
}
