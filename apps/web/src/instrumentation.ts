import type { Instrumentation } from "next";

/** Runs once when the server starts: wrong settings stop it here, not on someone's first visit. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { serverEnv } = await import("./lib/env");
  serverEnv();
}

/**
 * Every unexpected server error: one log line, and a count that Admin shows. The page's address is
 * left out because it can hold private links; the route file says where to look.
 */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const [{ describeError }, { countError }, { log }] = await Promise.all([
    import("./server/ops/describe-error"),
    import("./server/ops/errors"),
    import("./server/ops/log"),
  ]);
  const { name, digest } = describeError(error);
  const where = { route: context.routePath, kind: context.routeType, name, digest };
  log("error", "request_failed", { ...where, method: request.method });
  countError(where);
};
