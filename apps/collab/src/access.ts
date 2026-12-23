import { signInternalBody } from "./token.ts";

const PATH = "/api/internal/board-access";

/** Asks the web app what connected people may do now. Null when it cannot answer. */
export function accessChecker(webUrl: string, secret: string) {
  return async (checks: { b: string; s: string }[]): Promise<string[] | null> => {
    const body = JSON.stringify({ checks });
    const { ts, mac } = signInternalBody(PATH, body, secret, Math.floor(Date.now() / 1000));
    try {
      const res = await fetch(new URL(PATH, webUrl), {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-connect-ts": ts, "x-connect-mac": mac },
        body,
        signal: AbortSignal.timeout(20_000),
      });
      if (!res.ok) throw new Error(`status ${res.status}`);
      const data = (await res.json()) as { access?: unknown };
      return Array.isArray(data.access) ? data.access.map(String) : null;
    } catch (error) {
      console.error(
        JSON.stringify({ level: "warn", event: "access_check_failed", error: String(error) }),
      );
      return null;
    }
  };
}
