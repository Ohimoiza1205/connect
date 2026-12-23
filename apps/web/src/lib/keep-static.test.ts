import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const dir = mkdtempSync(path.join(tmpdir(), "keep-static-"));
const keep = path.join(dir, "kept");
afterEach(() => rmSync(dir, { recursive: true, force: true }));

/** A fresh container of this version, started once. */
function start(version: string) {
  const app = path.join(dir, "app");
  rmSync(app, { recursive: true, force: true });
  mkdirSync(path.join(app, ".next/static/chunks"), { recursive: true });
  writeFileSync(path.join(app, ".next/BUILD_ID"), version);
  writeFileSync(path.join(app, `.next/static/chunks/${version}.js`), version);
  writeFileSync(path.join(app, ".next/static/chunks/shared.js"), "the same in every version");
  const out = execFileSync(process.execPath, ["scripts/keep-static.mjs", app, keep], {
    cwd: path.join(__dirname, "../.."),
    encoding: "utf8",
  });
  return {
    out,
    has: (v: string) => existsSync(path.join(app, `.next/static/chunks/${v}.js`)),
    app,
  };
}

describe("keep-static", () => {
  it("gives a new version the files of the last ones, and forgets older ones", () => {
    expect(start("v1").out).toContain("1 version(s)");
    const two = start("v2");
    expect([two.has("v1"), two.has("v2")]).toEqual([true, true]);
    expect(readFileSync(path.join(two.app, ".next/static/chunks/v2.js"), "utf8")).toBe("v2");
    for (const v of ["v3", "v4"]) start(v);
    // Going back to the first version makes it one of the last ones again.
    expect(start("v1").has("v4")).toBe(true);
    const five = start("v5");
    expect(["v1", "v2", "v3", "v4"].map(five.has)).toEqual([true, false, true, true]);
    // What it keeps is what each version had itself, not a growing pile.
    expect(readdirSync(path.join(keep, "v5", "chunks")).sort()).toEqual(["shared.js", "v5.js"]);
  });
});
