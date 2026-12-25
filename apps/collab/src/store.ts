import { randomUUID } from "node:crypto";
import pg from "pg";
import type { ReplayStore } from "./replay.ts";

/** Where boards are kept. Postgres in real use; an in-memory version for tests. */
export interface BoardStore {
  /** The saved state, an empty array for a new board, or null if the board does not exist. */
  load(boardId: string): Promise<Uint8Array | null>;
  save(boardId: string, state: Uint8Array): Promise<void>;
  /** Lessons that are being kept (D-096). */
  replays?: ReplayStore;
  close(): Promise<void>;
}

/** An automatic version is kept at most every 10 minutes while people draw (D-029). */
export const AUTO_VERSION_EVERY_MS = 10 * 60 * 1000;
/** Automatic versions kept per board, at most; manual ones are kept until the board is deleted. */
export const AUTO_VERSIONS_KEPT = 30;
/** And at most this much of them, because each is a whole board with its pictures. */
export const AUTO_BYTES_KEPT = 100 * 1024 * 1024;

const HOUR = 60 * 60 * 1000;

/**
 * Which automatic versions to let go when there are too many or they are too big together: each
 * time the one that is missed least, because the versions around it are close for their age. What
 * stays is close together for today and further apart before, back to the oldest one. The newest
 * always stays, and the oldest until only two are left.
 */
export function versionsToDrop(
  versions: { id: string; at: Date; bytes: number }[],
  now: number,
): string[] {
  const left = [...versions].sort((a, b) => b.at.getTime() - a.at.getTime());
  let bytes = left.reduce((n, v) => n + v.bytes, 0);
  const drop: string[] = [];
  while (left.length > 1 && (left.length > AUTO_VERSIONS_KEPT || bytes > AUTO_BYTES_KEPT)) {
    let least = left.length - 1;
    let gap = Infinity;
    for (let i = 1; i < left.length - 1; i++) {
      const hole = left[i - 1]!.at.getTime() - left[i + 1]!.at.getTime();
      const g = hole / (now - left[i]!.at.getTime() + HOUR);
      if (g < gap) [least, gap] = [i, g];
    }
    const [gone] = left.splice(least, 1);
    bytes -= gone!.bytes;
    drop.push(gone!.id);
  }
  return drop;
}

export function postgresStore(databaseUrl: string): BoardStore {
  const pool = new pg.Pool({
    connectionString: databaseUrl,
    max: 5,
    connectionTimeoutMillis: 10_000,
    statement_timeout: 30_000,
    query_timeout: 35_000,
  });
  // Without a listener, Postgres restarting would end this process and everyone's open boards.
  pool.on("error", (e) => {
    console.error(JSON.stringify({ level: "warn", event: "db_connection_lost", error: e.message }));
  });
  return {
    async load(boardId) {
      const r = await pool.query<{ state: Buffer | null }>(
        `SELECT state FROM board WHERE id = $1`,
        [boardId],
      );
      if (r.rowCount === 0) return null;
      return r.rows[0].state ? new Uint8Array(r.rows[0].state) : new Uint8Array();
    },
    async save(boardId, state) {
      const bytes = Buffer.from(state);
      const client = await pool.connect();
      let broken: Error | undefined;
      try {
        await client.query("BEGIN");
        await client.query(
          `UPDATE board SET state = $2, "sizeBytes" = $3, "editedAt" = now(), "updatedAt" = now()
           WHERE id = $1`,
          [boardId, bytes, bytes.length],
        );
        const last = await client.query<{ createdAt: Date }>(
          `SELECT "createdAt" FROM board_version WHERE "boardId" = $1 AND kind = 'auto'
           ORDER BY "createdAt" DESC LIMIT 1`,
          [boardId],
        );
        const due =
          last.rowCount === 0 ||
          Date.now() - last.rows[0].createdAt.getTime() >= AUTO_VERSION_EVERY_MS;
        if (due) {
          await client.query(
            `INSERT INTO board_version (id, "boardId", kind, state, "sizeBytes")
             SELECT $1, $2, 'auto', $3, $4 WHERE EXISTS (SELECT 1 FROM board WHERE id = $2)`,
            [randomUUID(), boardId, bytes, bytes.length],
          );
          const all = await client.query<{ id: string; at: Date; bytes: number }>(
            `SELECT id, "createdAt" AS at, "sizeBytes" AS bytes FROM board_version
             WHERE "boardId" = $1 AND kind = 'auto'`,
            [boardId],
          );
          await client.query(`DELETE FROM board_version WHERE id = ANY($1)`, [
            versionsToDrop(all.rows, Date.now()),
          ]);
        }
        await client.query("COMMIT");
      } catch (e) {
        // If the connection itself failed, this fails too: throw the first error, drop the client.
        await client.query("ROLLBACK").catch((r: Error) => (broken = r));
        throw e;
      } finally {
        client.release(broken);
      }
    },
    replays: {
      async live(boardId) {
        const r = await pool.query<{ id: string; author: string; since: number; bytes: number }>(
          `SELECT r.id, r."authorId" AS author,
             (extract(epoch FROM (now() AT TIME ZONE 'UTC') - r."startedAt") * 1000
               - r."pausedMs")::float8 AS since,
             COALESCE((SELECT sum(length(data)) FROM replay_part p
                       WHERE p."replayId" = r.id AND p.kind = 'board_raw'), 0)::float8 AS bytes
           FROM lesson_replay r JOIN board b ON b."meetingId" = r."meetingId"
           WHERE b.id = $1 AND r.state = 'live' AND r."pausedAt" IS NULL ORDER BY r."startedAt" DESC LIMIT 1`,
          [boardId],
        );
        const row = r.rows[0];
        return row
          ? { id: row.id, author: row.author, sinceMs: Math.max(0, row.since), bytes: row.bytes }
          : null;
      },
      async add(replayId, run, seq, data) {
        const r = await pool.query(
          `INSERT INTO replay_part (id, "replayId", kind, run, seq, data)
           SELECT $1, $2, 'board_raw', $3, $4, $5
           WHERE EXISTS (SELECT 1 FROM lesson_replay WHERE id = $2 AND state IN ('live', 'ending'))`,
          [randomUUID(), replayId, run, seq, Buffer.from(data)],
        );
        return (r.rowCount ?? 0) > 0;
      },
    },
    close: () => pool.end(),
  };
}

export function memoryStore(
  boards: Map<string, Uint8Array>,
  replays?: BoardStore["replays"],
): BoardStore {
  return {
    replays,
    async load(id) {
      return boards.get(id) ?? null;
    },
    async save(id, state) {
      if (boards.has(id)) boards.set(id, state);
    },
    async close() {},
  };
}
