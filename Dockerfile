# Production image for Connect (Phase 19 prep, D-040). One image runs the web app, the
# whiteboard sync server and the jobs worker; deploy/compose.yml picks the command for each.
# Build: docker build -t connect .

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
RUN npm rebuild \
 && npm run postinstall -w @connect/web \
 && npm run build -w @connect/web \
 && npm prune --omit=dev --no-audit --no-fund \
 && npm install --no-save --no-audit --no-fund prisma@$(node -p "require('./apps/web/package.json').devDependencies.prisma")

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
RUN apt-get update -y && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
# Run as the unprivileged "node" user that the base image provides.
COPY --from=build --chown=node:node /app /app
USER node
EXPOSE 3000 1234
CMD ["npm", "run", "start", "-w", "@connect/web", "--", "--port", "3000"]
