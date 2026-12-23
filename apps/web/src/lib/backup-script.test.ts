import { execFileSync } from "node:child_process";
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

// deploy/backup.sh with stand-ins for the database programs: what it does when the disk fills up.

const SCRIPT = readFileSync(path.join(__dirname, "../../../../deploy/backup.sh"), "utf8");

/** `freeFor` says how many percent are free with that many copies there. */
function run(copies: number, freeFor: string) {
  const dir = mkdtempSync(path.join(tmpdir(), "backup-"));
  const [bin, backups] = [path.join(dir, "bin"), path.join(dir, "backups")];
  mkdirSync(bin);
  mkdirSync(backups);
  for (let i = 1; i <= copies; i++) {
    const file = path.join(backups, `connect-2026-12-${String(i).padStart(2, "0")}T000000.dump`);
    writeFileSync(file, "copy");
    execFileSync("touch", ["-d", `2026-12-${String(i).padStart(2, "0")}`, file]);
  }
  const program = (name: string, body: string) => {
    writeFileSync(path.join(bin, name), `#!/bin/sh\n${body}\n`);
    chmodSync(path.join(bin, name), 0o755);
  };
  program(
    "df",
    `n=$(ls ${backups}/*.dump | wc -l); free=$((${freeFor})); echo head; echo "disk 100 $((100 - free))000000 \${free}000000 x /"`,
  );
  program(
    "pg_dump",
    `for a in "$@"; do case $a in --file=*) echo new > "\${a#--file=}";; esac; done`,
  );
  program("pg_restore", "exit 0");
  program("chown", "exit 0");
  program("sync", "exit 0");
  program("psql", `echo "$@" >> ${dir}/recorded; exit 0`);
  const script = path.join(dir, "backup.sh");
  writeFileSync(script, SCRIPT.replaceAll("/backups", backups));
  let ok = true;
  try {
    execFileSync("sh", [script, "now"], {
      env: { ...process.env, PATH: `${bin}:${process.env.PATH}` },
      stdio: "pipe",
    });
  } catch {
    ok = false;
  }
  return {
    ok,
    left: readdirSync(backups).filter((f) => f.endsWith(".dump")),
    recorded: readFileSync(path.join(dir, "recorded"), "utf8"),
  };
}

describe("backup script", () => {
  it("keeps 14 copies while there is room", () => {
    const r = run(14, "60");
    expect(r.ok).toBe(true);
    expect(r.left).toHaveLength(14);
    expect(r.left).not.toContain("connect-2026-12-01T000000.dump");
  });

  it("lets go of the oldest copies when the disk fills up, never of the last three", () => {
    // Each copy takes 3 percent: 24 percent free with 12, 27 with 11.
    const some = run(12, "60 - 3 * n");
    expect(some.ok).toBe(true);
    expect(some.left).toHaveLength(12);
    expect(some.left).not.toContain("connect-2026-12-01T000000.dump");
    const full = run(14, "5");
    expect(full.left).toHaveLength(4);
    expect(full.left).toContain("connect-2026-12-14T000000.dump");
  });

  it("makes no copy that would fill the disk, and says so", () => {
    const r = run(5, "0");
    expect(r.ok).toBe(false);
    expect(r.left).toHaveLength(3);
    expect(r.recorded).toContain("The disk is too full for another copy.");
  });
});
