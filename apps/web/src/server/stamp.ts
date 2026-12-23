import "server-only";
import { createHash } from "node:crypto";

/**
 * A short name for what is stored right now. A save names the one it started from, and is refused
 * when something else was saved in between (lib/draft.ts).
 */
export function stampOf(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("base64url").slice(0, 16);
}
