# Production image for Connect (Phase 19 prep, D-040). One image runs the web app, the
# whiteboard sync server and the jobs worker; deploy/compose.yml picks the command for each.
# Build: deploy/update.sh, or docker compose -f deploy/compose.yml --env-file deploy/.env build

FROM node:22-bookworm-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
# Prisma needs OpenSSL.
RUN apt-get update -y && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/
COPY apps/collab/package.json apps/collab/
COPY packages/whiteboard-sync/package.json packages/whiteboard-sync/
# Install scripts run after the source is copied (Prisma's needs the schema).
RUN npm ci --no-audit --no-fund --ignore-scripts
COPY . .
# Without its own key each build would rename every action, and forms that people have open during
# an update would fail (D-059).
RUN --mount=type=secret,id=actions_key \
    NEXT_SERVER_ACTIONS_ENCRYPTION_KEY="$(cat /run/secrets/actions_key 2>/dev/null)" \
 && if [ -z "$NEXT_SERVER_ACTIONS_ENCRYPTION_KEY" ]; then \
      echo "NEXT_SERVER_ACTIONS_ENCRYPTION_KEY is not set in deploy/.env"; exit 1; fi \
 && export NEXT_SERVER_ACTIONS_ENCRYPTION_KEY \
 && npm rebuild \
 && npm run postinstall -w @connect/web \
 && npm run build -w @connect/web && rm -rf apps/web/.next/cache \
 && npm prune --omit=dev --no-audit --no-fund \
 && npm install --no-save --no-audit --no-fund prisma@$(node -p "require('./apps/web/package.json').devDependencies.prisma")

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
RUN apt-get update -y && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
# Run as the unprivileged "node" user that the base image provides.
COPY --from=build --chown=node:node /app /app
RUN install -d -o node -g node /app/kept-files
ARG APP_VERSION=by-hand
ENV APP_VERSION=$APP_VERSION
USER node
EXPOSE 3000 1234
CMD ["npm", "run", "start", "-w", "@connect/web", "--", "--port", "3000"]
