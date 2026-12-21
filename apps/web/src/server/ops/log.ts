import "server-only";

type Level = "info" | "warn" | "error";
type Fields = Record<string, string | number | boolean | null | undefined>;

/**
 * One JSON line per event on stdout or stderr, for whatever log service the host provides
 * (Phase 17). Only event names, ids and counts: never message bodies, emails, tokens or full IPs
 * (SEC-41). Keep field values short and non-personal.
 */
export function log(level: Level, event: string, fields: Fields = {}): void {
  const line = JSON.stringify({ level, event, time: new Date().toISOString(), ...fields });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

/** An error as "Name: message", cut short, without the stack (which can hold data). */
export function errorText(error: unknown): string {
  const text =
    error instanceof Error ? `${error.name}: ${error.message}` : `Error: ${String(error)}`;
  return text.length > 300 ? `${text.slice(0, 297)}...` : text;
}
