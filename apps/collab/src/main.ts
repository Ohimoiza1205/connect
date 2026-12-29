import { accessChecker } from "./access.ts";
import { createCollabServer } from "./server.ts";
import { postgresStore } from "./store.ts";

/** Starts the whiteboard sync server. Settings come from the environment (see .env.example). */
function required(name: string): string {
  const v = process.env[name];
  if (!v) {
    console.error(`${name} is not set. See docs/DEVELOPMENT.md (Whiteboards).`);
    process.exit(1);
  }
  return v;
}

const secret = required("COLLAB_SECRET");
if (secret.length < 32) {
  console.error("COLLAB_SECRET must be at least 32 characters.");
  process.exit(1);
}
const store = postgresStore(required("DATABASE_URL"));
const appUrl = required("APP_URL");
const server = createCollabServer({
  secret,
  appOrigin: new URL(appUrl).origin,
  otherOrigin: process.env.OTHER_APP_URL ? new URL(process.env.OTHER_APP_URL).origin : undefined,
  store,
  port: Number(process.env.COLLAB_PORT ?? 1234),
  address: process.env.COLLAB_HOST ?? "127.0.0.1",
  checkAccess: accessChecker(process.env.WEB_INTERNAL_URL || appUrl, secret),
});

await server.listen();
console.log(`Whiteboard sync server listening on ${server.webSocketURL}`);

/** One check at a time, a minute apart. */
let checking = false;
const recheck = setInterval(async () => {
  if (checking) return;
  checking = true;
  try {
    await server.recheckAccess();
  } catch (error) {
    console.error("access check failed", error);
  } finally {
    checking = false;
  }
}, 60_000);

let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  clearInterval(recheck);
  // Saves every open board before exiting.
  await server.destroy();
  await store.close();
  process.exit(0);
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
