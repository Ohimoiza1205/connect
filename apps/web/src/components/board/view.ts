type Box = { x: number; y: number; width: number; height: number };
type View = {
  scrollX: number;
  scrollY: number;
  zoom: { value: number };
  width: number;
  height: number;
};

/** Whether every drawn thing is on this screen. */
export function allInView(drawn: readonly Box[], v: View): boolean {
  const left = -v.scrollX;
  const top = -v.scrollY;
  const right = left + v.width / v.zoom.value;
  const bottom = top + v.height / v.zoom.value;
  return drawn.every(
    (e) =>
      Math.min(e.x, e.x + e.width) >= left &&
      Math.min(e.y, e.y + e.height) >= top &&
      Math.max(e.x, e.x + e.width) <= right &&
      Math.max(e.y, e.y + e.height) <= bottom,
  );
}
