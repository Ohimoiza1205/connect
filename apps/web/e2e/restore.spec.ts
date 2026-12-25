import { execFileSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync, readFileSync, chmodSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect } from "@playwright/test";
import { Client } from "pg";
import { joinFromInvite, ownerInvitePath, staffSignIn } from "./admin-helpers";
import { databaseUrl, testEmail } from "./helpers";
import { withOwnApp } from "./own-app";
import { test } from "./test";

// D-054: losing the database, practised with the real script (deploy/restore.sh).
databaseUrl(); // loads .env.local for local runs
test.skip(!process.env.JOBS_SECRET, "needs JOBS_SECRET");
test.describe.configure({ timeout: 180_000 });

const DEPLOY = path.join(__dirname, "..", "..", "..", "deploy");

/** Postgres tools of the same version as the server: this machine's, or the ones in the image. */
async function tools(database: string, files: string) {
  const url = new URL(database);
  const client = new Client({ connectionString: database });
  await client.connect();
  const { rows } = await client.query("SHOW server_version_num");
  await client.end();
  const major = String(Math.floor(Number(rows[0].server_version_num) / 10_000));
  const here = (() => {
    try {
      return /(\d+)\./.exec(execFileSync("pg_dump", ["--version"], { encoding: "utf8" }))?.[1];
    } catch {
      return undefined;
    }
  })();
  const env = {
    PGHOST: url.hostname,
    PGPORT: url.port || "5432",
    PGUSER: url.username,
    PGPASSWORD: decodeURIComponent(url.password),
    PGDATABASE: url.pathname.slice(1),
    BACKUPS: files,
  };
  return (...command: string[]) => {
    const [bin, args] =
      here === major
        ? [command[0]!, command.slice(1)]
        : [
            "docker",
            [
              ...["run", "--rm", "--network", "host"],
              ...["-v", `${files}:${files}`, "-v", `${DEPLOY}:${DEPLOY}:ro`],
              ...Object.entries(env).flatMap(([k, v]) => ["-e", `${k}=${v}`]),
              `postgres:${major}-alpine`,
              ...command,
            ],
          ];
    try {
      return execFileSync(bin, args, {
        env: { ...process.env, ...env },
        encoding: "utf8",
        stdio: "pipe",
      });
    } catch (error) {
      const failed = error as { stdout?: string; stderr?: string };
      return `FAILED ${failed.stdout ?? ""}${failed.stderr ?? ""}`;
    }
  };
}

test("everything comes back from a backup, and what was erased stays erased", async ({
  page,
  request,
}) => {
  test.skip(test.info().project.name === "phone", "a restore does not depend on the screen");
  const files = mkdtempSync(path.join(tmpdir(), "connect-restore-"));
  chmodSync(files, 0o777);
  try {
    await withOwnApp(request, 3197, async ({ url, database, db, stop, start }) => {
      const run = await tools(database, files);
      const restore = (...args: string[]) => run("sh", path.join(DEPLOY, "restore.sh"), ...args);
      const owner = testEmail("restore-owner");
      const auth = await joinFromInvite(
        page,
        `${url}${await ownerInvitePath(owner, "owner", database)}`,
        "Olu Owner",
      );
      const person = async (name: string) => {
        const id = randomUUID();
        await db.query(
          `INSERT INTO "user" (id, name, email, "emailVerified", status, "createdAt", "updatedAt")
           VALUES ($1, $2, $3, true, 'active', now(), now())`,
          [id, name, `${id}@example.com`],
        );
        await db.query(
          `INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt")
           VALUES ($1, $1, $1, now() + interval '1 day', now(), now())`,
          [id],
        );
        return id;
      };
      const at = "now() AT TIME ZONE 'UTC'";
      const [
        stays,
        erased,
        paused,
        unpaused,
        signedOut,
        keeps,
        leaves,
        child,
        tooYoung,
        lost,
        withdrawn,
        newChild,
      ] = [
        await person("Sam Stays"),
        await person("Erin Erased"),
        await person("Pat Paused"),
        await person("Una Unpaused"),
        await person("Sid Signed-out"),
        await person("Kay Keeps"),
        await person("Lee Leaves"),
        await person("Kit Child"),
        await person("Toby Young"),
        await person("Lou Lost"),
        await person("Will Withdrawn"),
        await person("Nia New"),
      ];
      await db.query(`UPDATE "user" SET "onboardedAt" = ${at} WHERE id <> ALL ($1)`, [
        [tooYoung, newChild],
      ]);
      await db.query(`UPDATE "user" SET status = 'suspended' WHERE id = $1`, [unpaused]);
      await db.query(`UPDATE "user" SET status = 'pending_guardian' WHERE id = $1`, [child]);
      await db.query(
        `UPDATE "user" SET "deletionRequestedAt" = ${at} - interval '29 days' WHERE id = $1`,
        [keeps],
      );
      await db.query(
        `INSERT INTO classroom (id, "ownerId", name, code, "updatedAt") VALUES ('class', $1, 'Maths', 'oldcode', now())`,
        [stays],
      );
      for (const id of [paused, signedOut, lost]) {
        await db.query(
          `INSERT INTO class_member (id, "classId", "userId", role) VALUES ($1, 'class', $1, 'student')`,
          [id],
        );
      }
      await db.query(
        `INSERT INTO meeting (id, code, kind, title, "hostId", "updatedAt") VALUES ('meeting', 'aaa-bbbb-ccc', 'instant', 'Maths', $1, now())`,
        [stays],
      );
      for (const id of ["deleted", "private", "kept"]) {
        await db.query(
          `INSERT INTO lesson_replay (id, "meetingId", "authorId", title, day, state, "sharedAt")
           VALUES ($1, 'meeting', $2, 'Maths', '2026-01-01', 'ready', now())`,
          [id, stays],
        );
        await db.query(
          `INSERT INTO replay_voice (id, "replayId", "userId") VALUES ($1 || '-a', $1, $2), ($1 || '-b', $1, $3)`,
          [id, stays, paused],
        );
      }
      await db.query(
        `INSERT INTO staff_member (id, email, name, role, "totpSealed") VALUES ('helper', 'helper@example.com', 'Hal', 'support', 'none')`,
      );
      const email = (id: string) =>
        db.query(
          `INSERT INTO email_job (id, kind, state, payload, "toHash", "expiresAt", "nextAt")
           VALUES ($1, 'notification', 'queued', 'x', 'x', now() + interval '1 day', now() + interval '1 day')`,
          [id],
        );
      await email("sent-since");
      run("pg_dump", "--no-owner", "--format=custom", `--file=${files}/connect-good.dump`);

      // Life goes on after the backup.
      const erase = async (id: string) => {
        await db.query(`DELETE FROM "user" WHERE id = $1`, [id]);
        await db.query(
          `INSERT INTO audit_event (id, action, "actorKind", "targetId") VALUES ($1, 'account_erased', 'system', $1)`,
          [id],
        );
      };
      await erase(erased);
      await db.query(`DELETE FROM "user" WHERE id = ANY ($1)`, [[tooYoung, lost]]);
      await db.query(`UPDATE "user" SET status = 'suspended' WHERE id = $1`, [paused]);
      await db.query(`UPDATE "user" SET status = 'active' WHERE id = ANY ($1)`, [
        [unpaused, child],
      ]);
      // A parent took back permission, and someone finished sign-up as a child.
      await db.query(
        `UPDATE "user" SET status = 'pending_guardian', "guardianWithdrawnAt" = ${at} WHERE id = $1`,
        [withdrawn],
      );
      await db.query(
        `UPDATE "user" SET status = 'pending_guardian', "onboardedAt" = ${at}, "birthDate" = ${at} - interval '12 years 6 months', "isMinor" = true WHERE id = $1`,
        [newChild],
      );
      await db.query(`UPDATE "user" SET "deletionRequestedAt" = NULL WHERE id = $1`, [keeps]);
      await db.query(`UPDATE "user" SET "deletionRequestedAt" = ${at} WHERE id = $1`, [leaves]);
      await db.query(`DELETE FROM session WHERE id = $1`, [signedOut]);
      await db.query(`DELETE FROM class_member WHERE id = $1`, [signedOut]);
      await db.query(`INSERT INTO class_removal ("classId", "userId") VALUES ('class', $1)`, [
        signedOut,
      ]);
      await db.query(`UPDATE classroom SET code = 'newcode'`);
      await db.query(`DELETE FROM lesson_replay WHERE id = 'deleted'`);
      await db.query(`UPDATE lesson_replay SET "sharedAt" = NULL WHERE id = 'private'`);
      await db.query(`DELETE FROM replay_voice WHERE id = 'kept-b'`);
      await db.query(`INSERT INTO user_block ("blockerId", "blockedId") VALUES ($1, $2)`, [
        stays,
        paused,
      ]);
      await db.query(
        `INSERT INTO brake (key, "on") VALUES ('guests', true), ('invite_only', true)`,
      );
      await db.query(`UPDATE staff_member SET "removedAt" = now() WHERE id = 'helper'`);
      await db.query(`INSERT INTO reminder_sent (key) VALUES ('told-already')`);
      await db.query(
        `INSERT INTO notification_setting ("userId", type, email) VALUES ($1, 'class_post', false)`,
        [stays],
      );
      await db.query(`UPDATE email_job SET state = 'sent', payload = NULL`);
      await email("still-waiting");
      // Someone who joined after the backup is lost, and what belongs to them must not get in the way.
      const late = await person("Zoe Late");
      await db.query(`INSERT INTO user_block ("blockerId", "blockedId") VALUES ($1, $2)`, [
        late,
        paused,
      ]);

      // Half a file never gets as far as the switch.
      const whole = readFileSync(`${files}/connect-good.dump`);
      writeFileSync(`${files}/connect-half.dump`, whole.subarray(0, whole.length * 0.7));
      expect(restore("list")).toContain("connect-good.dump");
      expect(restore("load", "connect-half.dump")).toContain("could not be read");
      expect(restore("switch")).toContain("Load a backup first");

      expect(restore("load", "connect-good.dump")).toContain("12 people");
      expect(restore("switch")).toContain("still using the database");
      await stop();
      await db.end();
      const switched = restore("switch");
      expect(switched).toContain("1 people are back who were gone without having been erased");
      expect(switched).toContain("1 people joined after the backup");
      expect(switched).toContain("done.");
      await start();

      let after = new Client({ connectionString: database });
      await after.connect();
      const ids = async (sql: string) =>
        (await after.query(sql)).rows.map((r) => r.id as string).sort();
      const tick = async () => {
        const answer = await request.post(`${url}/api/jobs/tick`, {
          headers: { authorization: `Bearer ${process.env.JOBS_SECRET}` },
        });
        expect(answer.ok()).toBe(true);
      };
      try {
        expect(await ids(`SELECT id FROM email_job WHERE state = 'queued'`)).toEqual([
          "still-waiting",
        ]);
        // They can make their account again although it is by invitation.
        expect(await ids(`SELECT email AS id FROM signup_invite`)).toEqual([`${late}@example.com`]);
        expect(await ids(`SELECT id FROM session WHERE id = '${signedOut}'`)).toEqual([]);
        expect(await ids(`SELECT id FROM session WHERE id = '${stays}'`)).toEqual([stays]);
        expect(await ids(`SELECT id FROM "user" WHERE status <> 'active'`)).toEqual(
          [paused, withdrawn, newChild].sort(),
        );
        expect(await ids(`SELECT id FROM "user" WHERE "guardianWithdrawnAt" IS NOT NULL`)).toEqual([
          withdrawn,
        ]);
        expect(
          await ids(
            `SELECT id FROM "user" WHERE "onboardedAt" IS NOT NULL AND "birthDate" IS NOT NULL`,
          ),
        ).toEqual([newChild]);
        expect(await ids(`SELECT id FROM class_member`)).toEqual([paused, lost].sort());
        expect(await ids(`SELECT "userId" AS id FROM class_removal`)).toEqual([signedOut]);
        expect(await ids(`SELECT code AS id FROM classroom`)).toEqual(["newcode"]);
        // A deleted lesson and a voice that was taken out stay gone, a private one stays private.
        expect(await ids(`SELECT id FROM lesson_replay`)).toEqual(["kept", "private"]);
        expect(await ids(`SELECT id FROM lesson_replay WHERE "sharedAt" IS NOT NULL`)).toEqual([
          "kept",
        ]);
        expect(await ids(`SELECT id FROM replay_voice`)).toEqual([
          "kept-a",
          "private-a",
          "private-b",
        ]);
        expect(await ids(`SELECT "blockerId" AS id FROM user_block`)).toEqual([stays]);
        expect(await ids(`SELECT key AS id FROM brake WHERE "on"`)).toEqual([
          "guests",
          "invite_only",
        ]);
        expect(await ids(`SELECT id FROM staff_member WHERE "removedAt" IS NOT NULL`)).toEqual([
          "helper",
        ]);
        expect(await ids(`SELECT key AS id FROM reminder_sent WHERE key = 'told-already'`)).toEqual(
          ["told-already"],
        );
        expect(await ids(`SELECT "userId" AS id FROM notification_setting`)).toEqual([stays]);
        await tick();
        expect(await ids(`SELECT id FROM "user"`)).toEqual(
          [
            stays,
            paused,
            unpaused,
            signedOut,
            keeps,
            leaves,
            child,
            lost,
            withdrawn,
            newChild,
          ].sort(),
        );
        expect(await ids(`SELECT id FROM "user" WHERE "deletionRequestedAt" IS NOT NULL`)).toEqual([
          leaves,
        ]);

        // The owner's authenticator still works, because the server secret is the same.
        await page.context().clearCookies();
        await staffSignIn(page, owner, auth, url);
        await expect(page).toHaveURL(`${url}/admin`);

        // With another secret it cannot be read: refused like any wrong code, and a new
        // invitation from the server sets up a new authenticator.
        await stop();
        await start(randomBytes(32).toString("base64"));
        await page.context().clearCookies();
        await staffSignIn(page, owner, auth, url);
        await expect(page.getByText("Those codes did not work.")).toBeVisible();
        const invite = (...more: string[]) => {
          try {
            return execFileSync("node", ["scripts/invite-owner.mjs", owner, ...more], {
              cwd: path.join(__dirname, ".."),
              env: { ...process.env, DATABASE_URL: database, APP_URL: url },
              encoding: "utf8",
              stdio: "pipe",
            });
          } catch (error) {
            return (error as { stderr: string }).stderr;
          }
        };
        expect(invite()).toContain("lost your authenticator");
        const link = /http\S+/.exec(invite("--force"))![0];
        await joinFromInvite(page, link, "Olu Owner");

        // Going back: what was decided in the meantime still counts there.
        await after.query(`DELETE FROM "user" WHERE id = $1`, [keeps]);
        await after.query(
          `INSERT INTO audit_event (id, action, "actorKind", "targetId") VALUES ($1, 'account_erased', 'system', $1)`,
          [keeps],
        );
        await stop();
        await after.end();
        expect(restore("undo")).toContain("from before again");
        after = new Client({ connectionString: database });
        await after.connect();
        expect(await ids(`SELECT id FROM "user" WHERE name = 'Zoe Late'`)).toEqual([late]);
        expect(
          await ids(
            `SELECT id FROM "user" WHERE "deletionRequestedAt" < ${at} - interval '30 days'`,
          ),
        ).toEqual([keeps]);

        // A damaged database: what cannot be read is named, and nobody stays signed in on trust.
        await after.query(`DROP TABLE session CASCADE`);
        await after.end();
        expect(restore("load", "connect-good.dump")).toContain("12 people");
        const damaged = restore("switch");
        expect(damaged).toContain("could not be read");
        expect(damaged).toContain("lost: session");
        after = new Client({ connectionString: database });
        await after.connect();
        expect(await ids(`SELECT id FROM session`)).toEqual([]);
        expect(await ids(`SELECT id FROM "user" WHERE status <> 'active'`)).toEqual(
          [paused, withdrawn, newChild].sort(),
        );
        expect(restore("clean")).toContain("only the database in use is left");
        expect(restore("undo")).toContain("no database from before");
      } finally {
        await after.end().catch(() => undefined);
      }
    });
  } finally {
    rmSync(files, { recursive: true, force: true });
  }
});
