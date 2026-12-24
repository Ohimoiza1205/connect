import { createServer, type Server, type Socket } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { listDate, readVerdict, scanBytes, scannerVersion } from "./clamd";

let server: Server | undefined;
const open = new Set<Socket>();
afterEach(() => {
  open.forEach((s) => s.destroy());
  open.clear();
  server?.close();
});

/** Listens like clamd, and hands everything it got so far to `answer` each time more arrives. */
async function listen(answer: (got: Buffer, socket: Socket) => void) {
  server = createServer((socket) => {
    let got = Buffer.alloc(0);
    open.add(socket);
    socket.on("error", () => undefined);
    socket.on("data", (d) => {
      got = Buffer.concat([got, d]);
      answer(got, socket);
    });
  });
  await new Promise<void>((done) => server!.listen(0, "127.0.0.1", done));
  return { host: "127.0.0.1", port: (server!.address() as { port: number }).port };
}

const ENDED = Buffer.alloc(4);

describe("the virus scanner", () => {
  it("sends the whole file in pieces, and reads the answer", async () => {
    const bytes = new Uint8Array(200_000).fill(7);
    let sent = Buffer.alloc(0);
    const at = await listen((got, socket) => {
      if (!got.subarray(-4).equals(ENDED)) return;
      const pieces: Buffer[] = [];
      let i = "zINSTREAM\0".length;
      for (let size = got.readUInt32BE(i); size > 0; size = got.readUInt32BE(i)) {
        pieces.push(got.subarray(i + 4, i + 4 + size));
        i += 4 + size;
      }
      sent = Buffer.concat(pieces);
      socket.end("stream: OK\0");
    });
    expect(await scanBytes(at, bytes)).toEqual({ state: "clean" });
    expect(sent.equals(Buffer.from(bytes))).toBe(true);
  });

  it("tells a virus from a file that is too complex", () => {
    expect(readVerdict("stream: Eicar-Test-Signature FOUND")).toEqual({
      state: "infected",
      virus: "Eicar-Test-Signature",
    });
    expect(readVerdict("stream: Heuristics.Limits.Exceeded.MaxFileSize FOUND")).toEqual({
      state: "too_complex",
    });
  });

  it("never takes an unclear answer for a clean file", async () => {
    for (const reply of ["", "OK", "INSTREAM size limit exceeded. ERROR", "stream: x ERROR"]) {
      expect(() => readVerdict(reply)).toThrow();
    }
    const cut = await listen((_, socket) => socket.end());
    await expect(scanBytes(cut, new Uint8Array(10))).rejects.toThrow();
    await new Promise((done) => server!.close(done));
    await expect(scanBytes(cut, new Uint8Array(10))).rejects.toThrow();
  });

  it("does not wait for ever", async () => {
    const at = await listen(() => undefined);
    await expect(scanBytes(at, new Uint8Array(10), 50)).rejects.toThrow("timed out");
  });

  it("reads how old the list of viruses is", async () => {
    const reply = "ClamAV 1.4.7/28217/Sun Dec 20 06:27:02 2026";
    const at = await listen((_, socket) => socket.end(`${reply}\0`));
    expect(await scannerVersion(at, 1000)).toBe(reply);
    expect(listDate(reply)?.toISOString()).toBe("2026-12-20T06:27:02.000Z");
    expect(listDate("ClamAV 1.4.7")).toBeNull();
  });
});
