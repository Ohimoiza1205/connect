import { defineConfig } from "prisma/config";

// Load apps/web/.env.local for local commands when present (Node 22+ built-in, no dotenv needed).
try {
  process.loadEnvFile(".env.local");
} catch {
  // No local env file: rely on the real environment (CI, hosting).
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: process.env.DATABASE_URL ?? "" },
});
