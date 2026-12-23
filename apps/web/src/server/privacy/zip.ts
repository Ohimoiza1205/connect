import { promisify } from "node:util";
import { crc32, deflateRaw } from "node:zlib";

const deflate = promisify(deflateRaw);

/**
 * A small ZIP writer for "Download my data" (PRIV-03). Files are deflated; already-compressed
 * files (images, PDFs, video) are stored as they are. No dependency: Node has deflate and CRC-32.
 * It comes out in pieces, so an archive of any size needs memory for one file at a time.
 * Entries over 4 GB (ZIP64) are not supported; Connect's per-person quota is far below that.
 */
export type ZipEntry = { path: string; data: Uint8Array; modified?: Date };

const STORED_TYPES = /\.(png|jpe?g|gif|webp|pdf|zip|mp4|webm|docx|xlsx|pptx)$/i;

function dosTime(d: Date): { time: number; date: number } {
  return {
    time: (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2),
    date: ((Math.max(1980, d.getFullYear()) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
  };
}

/** Make an archive path safe: forward slashes, no leading slash, no "..", no control chars. */
export function safePath(path: string): string {
  return path
    .replace(/\\/g, "/")
    .split("/")
    .map((part) => part.replace(/[\u0000-\u001f<>:"|?*]/g, "_").trim())
    .filter((part) => part && part !== "." && part !== "..")
    .join("/");
}

export async function* zipChunks(
  entries: AsyncIterable<ZipEntry> | Iterable<ZipEntry>,
): AsyncGenerator<Uint8Array> {
  const centrals: Buffer[] = [];
  let offset = 0;
  let count = 0;
  const used = new Set<string>();
  for await (const entry of entries) {
    let name = safePath(entry.path) || "file";
    // Two files with the same name: number the later ones ("notes (2).txt").
    for (let n = 2; used.has(name); n++) {
      name = safePath(entry.path).replace(/(\.[^./]+)?$/, (ext) => ` (${n})${ext}`);
    }
    used.add(name);
    const nameBytes = Buffer.from(name, "utf8");
    const raw = entry.data;
    const store = STORED_TYPES.test(name);
    const body = store ? raw : await deflate(raw);
    const method = store ? 0 : 8;
    const crc = crc32(raw);
    const { time, date } = dosTime(entry.modified ?? new Date());

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4); // version needed
    local.writeUInt16LE(0x0800, 6); // UTF-8 names
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(time, 10);
    local.writeUInt16LE(date, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    local.writeUInt16LE(0, 28);
    yield Buffer.concat([local, nameBytes]);
    yield body;

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4); // made by
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt16LE(time, 12);
    central.writeUInt16LE(date, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(body.length, 20);
    central.writeUInt32LE(raw.length, 24);
    central.writeUInt16LE(nameBytes.length, 28);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, nameBytes);
    count++;
    offset += local.length + nameBytes.length + body.length;
  }
  const centralSize = centrals.reduce((n, b) => n + b.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(count, 8);
  end.writeUInt16LE(count, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);
  yield Buffer.concat([...centrals, end]);
}
