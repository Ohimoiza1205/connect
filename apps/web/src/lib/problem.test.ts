import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  browserOf,
  errorKind,
  frameOf,
  pageShape,
  PAGE_WORDS,
  problemFrom,
  problemText,
} from "./problem";

const FRAME = "https://connect.example/_next/static/chunks/0a-b_c.12~x.js:1:4567";

function thrown(name: string, message: string, stack = `${name}: ${message}\n    at x (${FRAME})`) {
  return Object.assign(new Error(message), { name, stack });
}

describe("what a browser reports (D-061)", () => {
  it("keeps no id, code, name or question from the address", () => {
    expect(pageShape("/classes/cmf3k2/assignments/a1?student=ana")).toBe(
      "/classes/[id]/assignments/[id]",
    );
    expect(pageShape("/m/abc-defg-hij")).toBe("/m/[id]");
    // A meeting code that happens to be a word.
    expect(pageShape("/m/home")).toBe("/m/[id]");
    expect(pageShape("/ana@example.com/%3Cscript%3E")).toBe("/[id]/[id]");
    expect(pageShape("/")).toBe("/");
    expect(pageShape("/a/b/c/d/e/f/g/h")).toBe("/[id]/[id]/[id]/[id]/[id]/[id]");
  });

  it("knows every page there is", () => {
    const app = path.resolve(import.meta.dirname, "../app");
    const words = readdirSync(app, { recursive: true, withFileTypes: true })
      .filter((f) => f.name === "page.tsx")
      .flatMap((f) => path.relative(app, f.parentPath).split(path.sep))
      .filter((w) => /^[a-z]/.test(w));
    expect([...new Set(words)].filter((w) => !PAGE_WORDS.has(w))).toEqual([]);
  });

  it("keeps the kind of error, never its message", () => {
    const p = problemFrom(thrown("TypeError", "Cannot read 'Dear Ana, I am ill'"), "/messages/x");
    expect(p).toEqual({
      page: "/messages/[id]",
      name: "TypeError",
      at: "chunks/0a-b_c.12~x.js:1:4567",
    });
    expect(problemFrom(thrown("Error", "Minified React error #310; visit"), "/home")?.name).toBe(
      "React error 310",
    );
    expect(errorKind("Ana Smith")).toBe("Other");
    expect(errorKind("toString")).toBe("Other");
    expect(frameOf("at x (/_next/static/chunks/<b>ana</b>.js:1:2)")).toBeNull();
    // Safari and Firefox write it another way.
    expect(frameOf(`x@${FRAME}\nglobal code@${FRAME}`)).toBe("chunks/0a-b_c.12~x.js:1:4567");
  });

  it("leaves out what is not ours", () => {
    const foreign = "TypeError: x\n    at chrome-extension://abc/inject.js:1:2";
    expect(problemFrom(thrown("TypeError", "x", foreign), "/home")).toBeNull();
    const through = `${foreign}\n    at y (${FRAME})`;
    expect(problemFrom(thrown("TypeError", "x", through), "/home")).toBeNull();
    // A lost connection, in the words of each browser.
    for (const words of [
      "Failed to fetch",
      "NetworkError when attempting to fetch resource.",
      "Load failed",
    ])
      expect(problemFrom(thrown("TypeError", words), "/home")).toBeNull();
    // An update while the page was open.
    expect(problemFrom(thrown("ChunkLoadError", "Failed to load chunk x"), "/home")).toBeNull();
    expect(problemFrom(thrown("UnrecognizedActionError", "x"), "/home")).toBeNull();
    // A translated page.
    expect(problemFrom(thrown("Error", "Minified React error #418; x"), "/home")).toBeNull();
    expect(problemFrom(thrown("AbortError", "stopped"), "/home")).toBeNull();
    expect(problemFrom("text", "/home")).toBeNull();
    // The server counted this one.
    expect(problemFrom(Object.assign(thrown("Error", "x"), { digest: "1" }), "/home")).toBeNull();
  });

  it("names the browser and its main version only", () => {
    const at = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) ";
    expect(browserOf(`${at}Chrome/141.0.0.0 Safari/537.36`)).toBe("Chrome 141");
    expect(browserOf(`${at}Chrome/141.0.0.0 Safari/537.36 Edg/141.0.3.1`)).toBe("Edge 141");
    expect(
      browserOf(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1",
      ),
    ).toBe("Safari 18");
    expect(browserOf("Mozilla/5.0 (X11; rv:140.0) Gecko/20100101 Firefox/140.0")).toBe(
      "Firefox 140",
    );
    expect(browserOf("curl/8")).toBe("Other");
    expect(browserOf(null)).toBe("Other");
  });

  it("reads well in Admin", () => {
    expect(problemText("call_connect, Safari 18")).toBe("A call did not connect (Safari 18)");
    expect(problemText("Other")).toBe("Other");
  });
});
