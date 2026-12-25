/** How much of a picture may be cut away to make it larger: a third of its width, or a quarter of its height, because faces are high up. */
const SIDES = 1.5;
const HEIGHT = 0.75;
/**
 * In the small tall tiles of a group on a phone, up to 55%: people sit in the middle, and a face is
 * what one looks for. With one other person on the whole screen it stays a third, because they may
 * hold something up.
 */
const SIDES_TALL = 2.2;

/**
 * How large a picture is drawn inside its tile, as parts of the tile's width and height. The
 * picture fills that part and what sticks out is cut. Shapes are width divided by height.
 */
export function fitVideo(video: number, tile: number): { width: number; height: number } {
  if (!(video > 0) || !(tile > 0)) return { width: 1, height: 1 };
  // The tile is narrower than the picture: the sides are cut.
  if (tile < video)
    return {
      width: 1,
      height: Math.min(1, (tile / video) * (tile > 0.6 && tile < 0.9 ? SIDES_TALL : SIDES)),
    };
  // The tile is wider. A phone held upright is shown whole: its picture is mostly the person.
  return { width: Math.min(1, video / tile / (video < 1 ? 1 : HEIGHT)), height: 1 };
}
