import "server-only";
import { collabEnv } from "@/lib/env";
import { errorText, log } from "../ops/log";
import { TICKET_TTL_SECONDS, signInternal, signTicket } from "./token";

export type BoardTicketResponse =
  | { kind: "ok"; url: string; token: string; readOnly: boolean; now: number }
  | { kind: "not_configured" };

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
  return { kind: "ok", url: env.url, token, readOnly: !opts.canDraw, now: Date.now() };
}

async function askToClose(kind: "board" | "subject", id: string): Promise<void> {
  const env = collabEnv();
  if (!env) return;
  const path = kind === "board" ? "/internal/close" : "/internal/close-subject";
  const { ts, mac } = signInternal(path, id, env.secret, Math.floor(Date.now() / 1000));
  const url = `${env.internalUrl}${path}?${kind}=${encodeURIComponent(id)}&ts=${ts}&mac=${mac}`;
  try {
    await fetch(url, { method: "POST", signal: AbortSignal.timeout(3000) });
  } catch (error) {
    log("warn", "collab_close_failed", { error: errorText(error) });
  }
}

/**
 * Drops everyone connected to a board so they reconnect with a fresh ticket. Used after sharing
 * changes, removal of a person, or deletion. If this request is lost, the sync server's own check
 * (boardAccessNow, once a minute) closes them.
 */
export const closeBoardConnections = (boardId: string) => askToClose("board", boardId);

/** The same for every board one person (a user id, or "guest:<attendee id>") has open. */
export const closeSubjectConnections = (subject: string) => askToClose("subject", subject);
