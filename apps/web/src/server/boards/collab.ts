import "server-only";
import { collabEnv } from "@/lib/env";
import { TICKET_TTL_SECONDS, signInternal, signTicket } from "./token";

export type BoardTicketResponse =
  { kind: "ok"; url: string; token: string; readOnly: boolean } | { kind: "not_configured" };

/** A short-lived ticket for one board (D-029). The caller has already checked access. */
export function boardTicket(opts: {
  boardId: string;
  subject: string;
  name: string;
  canDraw: boolean;
}): BoardTicketResponse {
  const env = collabEnv();
  if (!env) return { kind: "not_configured" };
  const token = signTicket(
    {
      b: opts.boardId,
      s: opts.subject,
      n: opts.name.slice(0, 80),
      r: opts.canDraw ? "edit" : "view",
      e: Math.floor(Date.now() / 1000) + TICKET_TTL_SECONDS,
    },
    env.secret,
  );
  return { kind: "ok", url: env.url, token, readOnly: !opts.canDraw };
}

/**
 * Drops everyone connected to a board so they reconnect with a fresh ticket. Used after sharing
 * changes, removal of a person, or deletion. Best effort: tickets expire within 5 minutes anyway.
 */
export async function closeBoardConnections(boardId: string): Promise<void> {
  const env = collabEnv();
  if (!env) return;
  const path = "/internal/close";
  const { ts, mac } = signInternal(path, boardId, env.secret, Math.floor(Date.now() / 1000));
  const url = `${env.internalUrl}${path}?board=${encodeURIComponent(boardId)}&ts=${ts}&mac=${mac}`;
  try {
    await fetch(url, { method: "POST", signal: AbortSignal.timeout(3000) });
  } catch (e) {
    console.warn("Could not reach the whiteboard sync server", e);
  }
}
