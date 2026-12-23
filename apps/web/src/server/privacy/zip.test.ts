import { crc32, inflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { safePath, zipChunks, type ZipEntry } from "./zip";

async function buildZip(entries: ZipEntry[]): Promise<Buffer> {
  const parts: Uint8Array[] = [];
  for await (const part of zipChunks(entries)) parts.push(part);
  return Buffer.concat(parts);
}

/** Read a ZIP back through its central directory (enough to check our own writer). */
function readZip(zip: Buffer): Map<string, Buffer> {
  const end = zip.length - 22;
  expect(zip.readUInt32LE(end)).toBe(0x06054b50);
  const count = zip.readUInt16LE(end + 10);
  let p = zip.readUInt32LE(end + 16);
  const out = new Map<string, Buffer>();
  for (let i = 0; i < count; i++) {
    expect(zip.readUInt32LE(p)).toBe(0x02014b50);
    const method = zip.readUInt16LE(p + 10);
    const crc = zip.readUInt32LE(p + 16);
    const size = zip.readUInt32LE(p + 20);
    const nameLen = zip.readUInt16LE(p + 28);
    const local = zip.readUInt32LE(p + 42);
    const name = zip.subarray(p + 46, p + 46 + nameLen).toString("utf8");
    const localNameLen = zip.readUInt16LE(local + 26);
    const body = zip.subarray(local + 30 + localNameLen, local + 30 + localNameLen + size);
    const data = method === 8 ? inflateRawSync(body) : Buffer.from(body);
    expect(crc32(data)).toBe(crc);
    out.set(name, data);
    p += 46 + nameLen;
  }
  return out;
}

describe("zip writer", () => {
  it("writes files that read back exactly", async () => {
    const json = new TextEncoder().encode(JSON.stringify({ hello: "wörld" }, null, 2));
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
    const files = readZip(
      await buildZip([
        { path: "profile.json", data: json },
        { path: "files/photo.png", data: png },
      ]),
    );
    expect(files.get("profile.json")!.toString("utf8")).toContain("wörld");
    expect([...files.get("files/photo.png")!]).toEqual([...png]);
  });

  it("numbers duplicate names and cleans paths", async () => {
    const files = readZip(
      await buildZip([
        { path: "files/a.txt", data: new Uint8Array([1]) },
        { path: "files/a.txt", data: new Uint8Array([2]) },
        { path: "../../etc/passwd", data: new Uint8Array([3]) },
      ]),
    );
    expect([...files.keys()]).toEqual(["files/a.txt", "files/a (2).txt", "etc/passwd"]);
  });

  it("asks for a file only when the one before it has been taken", async () => {
    const read: number[] = [];
    async function* files() {
      for (const n of [1, 2, 3]) {
        read.push(n);
        yield { path: `${n}.png`, data: new Uint8Array([n]) };
      }
    }
    const zip = zipChunks(files());
    await zip.next();
    await zip.next();
    expect(read).toEqual([1]);
  });

  it("removes unsafe characters", () => {
    expect(safePath("/a\\b/c:d?.txt")).toBe("a/b/c_d_.txt");
  });
});
