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
const server = createCollabServer({
  secret,
  appOrigin: new URL(required("APP_URL")).origin,
  store,
  port: Number(process.env.COLLAB_PORT ?? 1234),
  address: process.env.COLLAB_HOST ?? "127.0.0.1",
});

await server.listen();
console.log(`Whiteboard sync server listening on ${server.webSocketURL}`);

async function stop() {
  // Saves every open board before exiting.
  await server.destroy();
  await store.close();
  process.exit(0);
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
