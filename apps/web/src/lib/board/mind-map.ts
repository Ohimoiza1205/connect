/** A mind map from a list: one idea on each line, and spaces in front of what belongs to it (D-087). */
export type Idea = { text: string; children: Idea[] };
export type PlacedIdea = {
  text: string;
  depth: number;
  /** Which of the main branches it hangs on, for its colour. */
  branch: number;
  parent: number | null;
  x: number;
  y: number;
  width: number;
  height: number;
};

export const MAX_IDEAS = 80;
const MAX_TEXT = 80;

export function ideasOf(typed: string): Idea | null {
  const lines = typed
    .split("\n")
    .map((l) => l.replace(/\t/g, "  "))
    .filter((l) => l.trim())
    .slice(0, MAX_IDEAS)
    .map((l) => ({
      depth: l.length - l.trimStart().length,
      text: l
        .trim()
        .replace(/^[-*•]\s+/, "")
        .slice(0, MAX_TEXT),
    }));
  const first = lines[0];
  if (!first) return null;
  const root: Idea = { text: first.text, children: [] };
  // The first line is the middle, whatever stands in front of it.
  const path: { depth: number; idea: Idea }[] = [{ depth: -1, idea: root }];
  for (const l of lines.slice(1)) {
    while (path.length > 1 && path.at(-1)!.depth >= l.depth) path.pop();
    const idea: Idea = { text: l.text, children: [] };
    path.at(-1)!.idea.children.push(idea);
    path.push({ depth: l.depth, idea });
  }
  return root;
}

const ACROSS = 90;
const DOWN = 18;
const widthOf = (text: string, depth: number) =>
  Math.min(260, Math.max(90, text.length * (depth === 0 ? 14 : 10.5) + 40));
const heightOf = (text: string, depth: number) => {
  const lines = Math.ceil((text.length * (depth === 0 ? 14 : 10.5)) / 215);
  return (depth === 0 ? 40 : 28) + Math.max(1, lines) * (depth === 0 ? 30 : 24);
};

/** The middle, with half of the branches on each side. Parents come before their children. */
export function placeIdeas(root: Idea): PlacedIdea[] {
  const out: PlacedIdea[] = [];
  const w = widthOf(root.text, 0);
  const h = heightOf(root.text, 0);
  out.push({
    text: root.text,
    depth: 0,
    branch: 0,
    parent: null,
    x: -w / 2,
    y: -h / 2,
    width: w,
    height: h,
  });

  const tall = (i: Idea, depth: number): number =>
    Math.max(
      heightOf(i.text, depth),
      i.children.reduce((n, c) => n + tall(c, depth + 1) + DOWN, -DOWN),
    );
  const place = (
    i: Idea,
    depth: number,
    branch: number,
    parent: number,
    near: number,
    top: number,
    side: 1 | -1,
  ) => {
    const width = widthOf(i.text, depth);
    const height = heightOf(i.text, depth);
    const room = tall(i, depth);
    const x = side === 1 ? near + ACROSS : near - ACROSS - width;
    const me =
      out.push({
        text: i.text,
        depth,
        branch,
        parent,
        x,
        y: top + room / 2 - height / 2,
        width,
        height,
      }) - 1;
    const children = i.children.reduce((n, c) => n + tall(c, depth + 1) + DOWN, -DOWN);
    let y = top + (room - children) / 2;
    for (const c of i.children) {
      place(c, depth + 1, branch, me, side === 1 ? x + width : x, y, side);
      y += tall(c, depth + 1) + DOWN;
    }
  };
  // Three branches read well in one column. From four on, they go to both sides.
  const half =
    root.children.length < 4 ? root.children.length : Math.ceil(root.children.length / 2);
  const sides: [Idea[], 1 | -1, number][] = [
    [root.children.slice(0, half), 1, 0],
    [root.children.slice(half), -1, half],
  ];
  for (const [branches, side, from] of sides) {
    let y = -branches.reduce((n, c) => n + tall(c, 1) + DOWN, -DOWN) / 2;
    branches.forEach((c, i) => {
      place(c, 1, from + i, 0, (side * w) / 2, y, side);
      y += tall(c, 1) + DOWN;
    });
  }
  return out;
}
