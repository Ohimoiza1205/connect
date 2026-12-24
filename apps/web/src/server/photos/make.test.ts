import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { makePhoto, PHOTO_SIZE } from "./make";

const picture = () =>
  sharp({ create: { width: 600, height: 400, channels: 3, background: "#aa3311" } });

describe("profile photos", () => {
  it("are made again, small, square and without what the camera wrote", async () => {
    const sent = await picture()
      .withExif({ IFD0: { Copyright: "secret-place" } })
      .jpeg()
      .toBuffer();
    expect(sent.includes("secret-place")).toBe(true);
    const made = (await makePhoto(Buffer.concat([sent, Buffer.from("<script>")]), "image/jpeg"))!;
    const meta = await sharp(made).metadata();
    expect(meta).toMatchObject({ format: "webp", width: PHOTO_SIZE, height: PHOTO_SIZE });
    expect(meta.exif).toBeUndefined();
    expect(Buffer.from(made).includes("secret-place")).toBe(false);
    expect(Buffer.from(made).includes("<script>")).toBe(false);
  });

  it("refuse what is not a picture, or only looks like one", async () => {
    const png = await picture().png().toBuffer();
    expect(await makePhoto(png.subarray(0, 60), "image/png")).toBeNull();
    expect(await makePhoto(Buffer.from("%PDF-1.7"), "application/pdf")).toBeNull();
    expect(await makePhoto(Buffer.from("<svg/>"), "image/svg+xml")).toBeNull();
    // Small to send, enormous to open.
    const bomb = await sharp({
      create: { width: 9000, height: 9000, channels: 3, background: "#fff" },
    })
      .png()
      .toBuffer();
    expect(await makePhoto(bomb, "image/png")).toBeNull();
  });
});
