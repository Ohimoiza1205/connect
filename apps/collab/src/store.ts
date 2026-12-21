import { randomUUID } from "node:crypto";
import pg from "pg";

/** Where boards are kept. Postgres in real use; an in-memory version for tests. */
export interface BoardStore {
  /** The saved state, an empty array for a new board, or null if the board does not exist. */
  load(boardId: string): Promise<Uint8Array | null>;
  save(boardId: string, state: Uint8Array): Promise<void>;
  close(): Promise<void>;
}

/** An automatic version is kept at most every 10 minutes while people draw (D-029). */
export const AUTO_VERSION_EVERY_MS = 10 * 60 * 1000;
/** Automatic versions kept per board; manual ones are kept until the board is deleted. */
export const AUTO_VERSIONS_KEPT = 30;

export function postgresStore(databaseUrl: string): BoardStore {
  const pool = new pg.Pool({ connectionString: databaseUrl, max: 5 });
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
          await client.query(
            `DELETE FROM board_version WHERE id IN (
               SELECT id FROM board_version WHERE "boardId" = $1 AND kind = 'auto'
               ORDER BY "createdAt" DESC OFFSET $2)`,
            [boardId, AUTO_VERSIONS_KEPT],
          );
        }
        await client.query("COMMIT");
      } catch (e) {
        await client.query("ROLLBACK");
        throw e;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
}

export function memoryStore(boards: Map<string, Uint8Array>): BoardStore {
  return {
    async load(id) {
      return boards.get(id) ?? null;
    },
    async save(id, state) {
      if (boards.has(id)) boards.set(id, state);
    },
    async close() {},
  };
}
