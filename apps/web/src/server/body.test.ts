import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { readBytes, readJson } from "./body";

function streamed(chunks: number, size: number, sent: { n: number }): Request {
  const body = new ReadableStream<Uint8Array>({
    pull(c) {
      if (sent.n >= chunks) return c.close();
      sent.n++;
      c.enqueue(new Uint8Array(size));
    },
  });
  return new Request("http://x/", { method: "POST", body, duplex: "half" } as RequestInit);
}

describe("request size limits (SEC-31)", () => {
  it("stops reading a body with no declared length once it is too large", async () => {
    const sent = { n: 0 };
    expect(await readBytes(streamed(1000, 1024, sent), 10 * 1024)).toBeNull();
    expect(sent.n).toBeLessThan(20);
  });
  it("refuses a declared length without reading", async () => {
    const req = new Request("http://x/", {
      method: "POST",
      body: "abcdef",
      headers: { "content-length": "999999" },
    });
    expect(await readBytes(req, 100)).toBeNull();
  });
  it("returns small bodies whole", async () => {
    const req = () => new Request("http://x/", { method: "POST", body: '{"a":1}' });
    expect((await readBytes(req(), 100))?.length).toBe(7);
    expect(await readJson(req())).toEqual({ a: 1 });
    expect(await readJson(req(), 3)).toBeNull();
  });
  it("drops the zero character, which the database refuses", async () => {
    const req = new Request("http://x/", { method: "POST", body: '{"text":"a\\u0000b"}' });
    expect(await readJson(req)).toEqual({ text: "ab" });
  });
  it("treats malformed JSON as nothing", async () => {
    expect(await readJson(new Request("http://x/", { method: "POST", body: "{" }))).toBeNull();
  });
  it("treats a sender who left half way as nothing, not as a fault", async () => {
    const body = new ReadableStream<Uint8Array>({
      start: (c) => c.enqueue(new Uint8Array(4)),
      pull: (c) => c.error(new Error("ECONNRESET")),
    });
    const left = { method: "POST", body, duplex: "half" } as RequestInit;
    expect(await readBytes(new Request("http://x/", left), 100)).toBeNull();
  });
});
