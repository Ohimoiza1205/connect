import "server-only";
import sharp from "sharp";

export const PHOTO_SIZE = 256;
/** More pixels than any phone camera, and few enough for the memory of a small server. */
const MAX_PIXELS = 60_000_000;
const TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

/**
 * A small new picture from the pixels of the one that was sent. Nothing else of the file is kept:
 * not where and when it was taken, and nothing that hides behind the picture. Null when it is not
 * a picture that can be read.
 */
export async function makePhoto(bytes: Uint8Array, mime: string): Promise<Uint8Array | null> {
  if (!TYPES.has(mime)) return null;
  try {
    return await sharp(bytes, { limitInputPixels: MAX_PIXELS, failOn: "error" })
      .timeout({ seconds: 10 })
      .autoOrient()
      .resize(PHOTO_SIZE, PHOTO_SIZE, { fit: "cover" })
      .flatten({ background: "#ffffff" })
      .webp({ quality: 82 })
      .toBuffer();
  } catch {
    return null;
  }
}
