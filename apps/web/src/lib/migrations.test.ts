import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const DIR = path.join(__dirname, "../../prisma/migrations");
/** Migrations from before the rule. Nothing was online yet when they were written. */
const RULE_STARTS = "20261223190000";
const EXCEPTION = /^-- breaks the version before: .{20,}/im;

/**
 * What the version before cannot live with. While an update goes out it still answers people on the
 * new database, and it is what the server goes back to when the new version does not work (D-060).
 */
function breaks(sql: string): string[] {
  const found: string[] = [];
  const text = sql.replace(/--.*$/gm, "");
  const made = new Set([...text.matchAll(/CREATE TABLE "(\w+)"/gi)].map((m) => m[1]));
  for (const s of text.split(";").map((x) => x.replace(/\s+/g, " ").trim())) {
    const table = /(?:ALTER TABLE|ON) (?:ONLY )?"(\w+)"/i.exec(s)?.[1];
    if (table && made.has(table)) continue;
    if (/\bDROP (TABLE|COLUMN|TYPE)\b/i.test(s)) found.push(`removes something: ${s}`);
    if (/\bRENAME\b/i.test(s)) found.push(`renames something: ${s}`);
    if (/\bSET NOT NULL\b|\bTYPE\b.*\bUSING\b|\bSET DATA TYPE\b/i.test(s)) {
      found.push(`changes a column that is in use: ${s}`);
    }
    if (/^ALTER TABLE/i.test(s)) {
      for (const part of s.split(/,(?= ?ADD COLUMN)/i)) {
        if (/ADD COLUMN.*NOT NULL/i.test(part) && !/DEFAULT/i.test(part)) {
          found.push(`needs a value that the version before does not give: ${part.trim()}`);
        }
      }
    }
    if (/^CREATE UNIQUE INDEX/i.test(s)) found.push(`refuses what was allowed before: ${s}`);
  }
  return found;
}

describe("database changes", () => {
  it("happen completely or not at all", () => {
    // Prisma runs a file statement by statement: without this, a failure half way leaves the first
    // half behind, and the corrected version then fails on what is already there.
    for (const name of readdirSync(DIR).filter((n) => /^\d{14}_/.test(n) && n > RULE_STARTS)) {
      const sql = readFileSync(path.join(DIR, name, "migration.sql"), "utf8");
      const lines = sql.replace(/--.*$/gm, "").trim();
      expect(/^BEGIN;[\s\S]*\bCOMMIT;$/.test(lines), `${name}: BEGIN; ... COMMIT;`).toBe(true);
    }
  });

  it("only add, so that the version before keeps working", () => {
    for (const name of readdirSync(DIR).filter((n) => /^\d{14}_/.test(n) && n > RULE_STARTS)) {
      const sql = readFileSync(path.join(DIR, name, "migration.sql"), "utf8");
      if (EXCEPTION.test(sql)) continue;
      expect(breaks(sql), `${name}: do it in two updates, see docs/DEVELOPMENT.md`).toEqual([]);
    }
  });

  it("are recognised", () => {
    expect(breaks(`ALTER TABLE "a" ADD COLUMN "x" TEXT, ADD COLUMN "y" INT NOT NULL DEFAULT 0;`)) //
      .toEqual([]);
    expect(breaks(`CREATE TABLE "b" ("id" TEXT NOT NULL); CREATE UNIQUE INDEX "i" ON "b"("id");`)) //
      .toEqual([]);
    for (const bad of [
      `DROP TABLE "a";`,
      `ALTER TABLE "a" DROP COLUMN "x";`,
      `ALTER TABLE "a" RENAME COLUMN "x" TO "y";`,
      `ALTER TABLE "a" ALTER COLUMN "x" SET NOT NULL;`,
      `ALTER TABLE "a" ALTER COLUMN "x" SET DATA TYPE INTEGER;`,
      `ALTER TABLE "a" ADD COLUMN "y" INT NOT NULL DEFAULT 0, ADD COLUMN "x" TEXT NOT NULL;`,
      `CREATE UNIQUE INDEX "i" ON "a"("x");`,
    ]) {
      expect(breaks(bad), bad).toHaveLength(1);
    }
  });
});
