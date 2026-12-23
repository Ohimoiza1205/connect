"use client";
import Link from "next/link";
import { useState, type KeyboardEvent } from "react";
import { Avatar } from "@/components/app/avatar";

export type GridCell = {
  /** What the cell says: a grade, or where the work stands. */
  text: string;
  note: string | null;
  kind: "to_grade" | "missing" | "waiting" | "returned";
};
export type GridWork = { id: string; title: string; points: number | null };
export type GridStudent = { id: string; name: string; cells: GridCell[] };

const tone: Record<GridCell["kind"], string> = {
  to_grade: "bg-accent-subtle text-accent font-medium",
  missing: "text-danger",
  waiting: "text-muted",
  returned: "",
};

/**
 * The gradebook (ASG-06). It opens on everything and can show only the students with work to
 * grade or work missing. Arrow keys move between cells; on a phone one assignment shows at a time.
 */
export function GradeGrid({
  base,
  work,
  students,
}: {
  base: string;
  work: GridWork[];
  students: GridStudent[];
}) {
  const [only, setOnly] = useState<"all" | "to_grade" | "missing">("all");
  const [picked, setPicked] = useState(
    () =>
      work.find((_, i) => students.some((s) => s.cells[i]!.kind === "to_grade"))?.id ?? work[0]!.id,
  );
  const count = (kind: GridCell["kind"]) =>
    students.reduce((n, s) => n + s.cells.filter((c) => c.kind === kind).length, 0);
  const rows =
    only === "all" ? students : students.filter((s) => s.cells.some((c) => c.kind === only));
  // With a filter on, assignments that have none of it step aside as well.
  const columns = work
    .map((w, i) => ({ ...w, i }))
    .filter(({ i }) => only === "all" || students.some((s) => s.cells[i]!.kind === only));
  const at = Math.max(
    0,
    work.findIndex((w) => w.id === picked),
  );

  function move(e: KeyboardEvent<HTMLTableElement>) {
    const step = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[
      e.key
    ];
    const from = (e.target as HTMLElement).closest<HTMLElement>("[data-cell]");
    if (!step || !from) return;
    const [r, c] = from.dataset.cell!.split(":").map(Number) as [number, number];
    const to = e.currentTarget.querySelector<HTMLElement>(
      `[data-cell="${r + step[0]!}:${c + step[1]!}"]`,
    );
    if (!to) return;
    e.preventDefault();
    to.focus();
  }

  const chips = (
    [
      ["all", "Everyone", students.length],
      ["to_grade", "To grade", count("to_grade")],
      ["missing", "Missing", count("missing")],
    ] as const
  ).filter(([k, , n]) => k === "all" || n > 0);
  const href = (w: string, s: string) => `${base}/assignments/${w}/students/${s}`;
  return (
    <div className="space-y-4">
      {chips.length > 1 ? (
        <div role="group" aria-label="Show" className="flex flex-wrap gap-2">
          {chips.map(([k, label, n]) => (
            <button
              key={k}
              type="button"
              aria-pressed={only === k}
              onClick={() => setOnly(k)}
              className={`h-10 rounded-full border px-4 font-medium ${only === k ? "border-accent bg-accent-subtle text-accent" : "border-border-strong hover:bg-surface"}`}
            >
              {label} <span className="font-normal tabular-nums">{n}</span>
            </button>
          ))}
        </div>
      ) : null}

      <div className="md:hidden">
        <label htmlFor="grid-work" className="sr-only">
          Assignment
        </label>
        <select
          id="grid-work"
          value={work[at]!.id}
          onChange={(e) => setPicked(e.target.value)}
          className="select-arrow h-12 w-full rounded-lg border border-border-strong bg-raised px-3.5 font-medium"
        >
          {work.map((w) => (
            <option key={w.id} value={w.id}>
              {w.title}
            </option>
          ))}
        </select>
        <ul className="mt-2 divide-y divide-border-subtle">
          {students
            .filter((s) => only === "all" || s.cells[at]!.kind === only)
            .map((s) => {
              const c = s.cells[at]!;
              return (
                <li key={s.id}>
                  <Link
                    href={href(work[at]!.id, s.id)}
                    className="flex min-h-14 items-center gap-3"
                  >
                    <Avatar id={s.id} name={s.name} size={36} />
                    <span className="min-w-0 flex-1 truncate font-medium">{s.name}</span>
                    <span className={`rounded-md px-2 py-1 tabular-nums ${tone[c.kind]}`}>
                      {c.text}
                      {c.note ? <span className="text-sm"> {c.note}</span> : null}
                    </span>
                  </Link>
                </li>
              );
            })}
        </ul>
      </div>

      <div className="overflow-auto rounded-lg border border-border-subtle max-md:hidden md:max-h-[75vh]">
        {/* The look of a cell is said once here: a big class has thousands of them. */}
        <table
          onKeyDown={move}
          className="w-full border-separate border-spacing-0 text-left [&_td]:border-b [&_td]:border-border-subtle [&_td]:p-0 [&_td>a]:flex [&_td>a]:h-12 [&_td>a]:items-center [&_td>a]:gap-1.5 [&_td>a]:border-l [&_td>a]:border-border-subtle [&_td>a]:px-3 [&_td>a]:tabular-nums [&_td>a]:-outline-offset-2 [&_td>a]:hover:bg-surface [&_tr:last-child_td]:border-b-0"
        >
          <thead>
            <tr>
              <th
                scope="col"
                className="sticky top-0 left-0 z-20 min-w-52 border-b border-border-subtle bg-bg px-4 py-3 align-bottom font-medium text-text-2"
              >
                Student
              </th>
              {columns.map((w) => (
                <th
                  key={w.id}
                  scope="col"
                  className="sticky top-0 z-10 w-[8.5rem] min-w-[8.5rem] border-b border-l border-border-subtle bg-bg px-3 py-3 align-bottom font-medium"
                >
                  <Link
                    href={`${base}/assignments/${w.id}`}
                    className="line-clamp-2 hover:underline"
                  >
                    {w.title}
                  </Link>
                  <span className="block text-sm font-normal text-text-2">
                    {w.points ? `out of ${w.points}` : "not graded"}
                  </span>
                </th>
              ))}
              <th
                aria-hidden="true"
                className="sticky top-0 w-full border-b border-border-subtle bg-bg"
              />
            </tr>
          </thead>
          <tbody>
            {rows.map((s, r) => (
              <tr key={s.id} className="group">
                <th
                  scope="row"
                  className="sticky left-0 z-10 border-b border-border-subtle bg-bg px-4 font-medium group-last:border-b-0"
                >
                  <span className="flex items-center gap-3">
                    <Avatar id={s.id} name={s.name} size={28} />
                    <span className="truncate">{s.name}</span>
                  </span>
                </th>
                {columns.map((w, i) => {
                  const c = s.cells[w.i]!;
                  return (
                    <td key={w.id}>
                      <Link
                        href={href(w.id, s.id)}
                        data-cell={`${r}:${i}`}
                        aria-label={`${[c.text, c.note].filter(Boolean).join(", ")}, ${s.name}, ${w.title}`}
                        prefetch={false}
                        className={`${tone[c.kind]} ${only !== "all" && c.kind !== only ? "opacity-45" : ""}`}
                      >
                        {c.text}
                        {c.note ? <span className="text-sm">{c.note}</span> : null}
                      </Link>
                    </td>
                  );
                })}
                <td aria-hidden="true" />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
