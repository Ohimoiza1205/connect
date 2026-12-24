/** Apart from the drawing library, which cannot be loaded on the server. */
export type Box = { x: number; y: number; width: number; height: number };

export const boundsOf = (all: readonly Box[]): Box => {
  const x = Math.min(...all.map((e) => Math.min(e.x, e.x + e.width)));
  const y = Math.min(...all.map((e) => Math.min(e.y, e.y + e.height)));
  return {
    x,
    y,
    width: Math.max(...all.map((e) => Math.max(e.x, e.x + e.width))) - x,
    height: Math.max(...all.map((e) => Math.max(e.y, e.y + e.height))) - y,
  };
};
