import { connect } from "node:net";

/**
 * Talks to ClamAV's scanner program, clamd (D-080). One connection for each question. Anything but
 * a clear answer is an error: a file is never called clean because the scanner was silent.
 */
export type ScannerAddress = { host: string; port: number };

export type Verdict =
  | { state: "clean" }
  | { state: "infected"; virus: string }
  /** Too many layers or too large inside to look at everything. Not a virus, but not checked. */
  | { state: "too_complex" };

/** clamd gives up on one file after 45 seconds (deploy/clamav/clamd.conf), so this is longer. */
const SCAN_MS = 60_000;
const CHUNK = 64 * 1024;

export function readVerdict(reply: string): Verdict {
  if (reply === "stream: OK") return { state: "clean" };
  const virus = /^stream: (.+) FOUND$/.exec(reply)?.[1];
  if (!virus) throw new Error(`scanner answered: ${reply.slice(0, 200) || "nothing"}`);
  if (virus.startsWith("Heuristics.Limits.Exceeded")) return { state: "too_complex" };
  return { state: "infected", virus: virus.slice(0, 200) };
}

/** "ClamAV 1.4.7/28217/Sun Dec 20 06:27:02 2026": when its list of known viruses was made. */
export function listDate(version: string): Date | null {
  const text = version.split("/")[2];
  const at = text ? Date.parse(`${text} UTC`) : NaN;
  return Number.isNaN(at) ? null : new Date(at);
}

function ask(to: ScannerAddress, ms: number, command: string, body?: Uint8Array): Promise<string> {
  return new Promise((resolve, reject) => {
    const parts: Buffer[] = [];
    let settled = false;
    const socket = connect(to);
    const end = (error: Error | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      socket.destroy();
      if (error) reject(error);
      else resolve(Buffer.concat(parts).toString("utf8").split("\0")[0]!.trim());
    };
    // For the whole question, so a scanner that answers one byte at a time cannot hold it open.
    const timer = setTimeout(() => end(new Error("scanner timed out")), ms);
    socket.on("error", (error) => end(error));
    socket.on("data", (d) => {
      parts.push(d);
      if (d.includes(0)) end(null);
    });
    socket.on("close", () => end(null));
    socket.on("connect", () => {
      socket.write(`z${command}\0`);
      if (!body) return;
      for (let i = 0; i < body.length; i += CHUNK) {
        const chunk = body.subarray(i, i + CHUNK);
        const size = Buffer.alloc(4);
        size.writeUInt32BE(chunk.length);
        socket.write(size);
        socket.write(chunk);
      }
      socket.write(Buffer.alloc(4));
    });
  });
}

/** Throws when the scanner cannot be reached or does not give a clear answer. */
export async function scanBytes(
  to: ScannerAddress,
  bytes: Uint8Array,
  ms = SCAN_MS,
): Promise<Verdict> {
  return readVerdict(await ask(to, ms, "INSTREAM", bytes));
}

export async function scannerVersion(to: ScannerAddress, ms: number): Promise<string> {
  const reply = await ask(to, ms, "VERSION");
  if (!reply.startsWith("ClamAV ")) throw new Error("not a scanner");
  return reply;
}
