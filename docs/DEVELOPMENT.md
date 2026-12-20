# Development guide

How to run Connect on your own computer. Written for Windows (PowerShell); macOS and Linux work the same way.

## What you need once

| Tool | Why | Get it |
| --- | --- | --- |
| Node.js 24 LTS (22.12 or newer works) | Runs the app and tools | https://nodejs.org (LTS installer) |
| Git | Version control | https://git-scm.com |
| Docker Desktop | Local database, cache and email catcher (needed from Phase 05) | https://www.docker.com/products/docker-desktop |
| Claude Code | Your implementation engineer | already installed |

Check in PowerShell:

```
node -v
npm -v
git --version
```

## First run

```
cd C:\Users\ohimo\connect
git pull
npm install
npm run dev
```

Open http://localhost:3000. You should see "Connect is being built".

## Everyday commands (run from the repo folder)

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the app with live reload |
| `npm run check` | Formatting, lint, type check and unit tests in one go. Run before pushing |
| `npm test` | Unit tests only |
| `npm run build` | Production build |
| `npm run test:e2e` | End-to-end and accessibility tests against a production build (run `npm run build` first; first time also run `npx playwright install chromium` inside `apps/web`) |
| `npm run format` | Fixes formatting |
| `npm run services:up` / `services:down` | Starts or stops Postgres, Valkey and Mailpit in Docker |

## Repository layout

```
apps/web/                 Next.js app (website, product and admin, one codebase)
  src/app/                Routes (App Router)
  src/components/         UI building blocks (brand, ui)
  src/lib/                Shared helpers (env validation, class names)
  src/server/policy/      Central permission rules (every server action must use them)
  e2e/                    Playwright end-to-end and accessibility tests
brand/                    Logo files
design/                   Design tokens, mockups and the sign-in prototype
docs/                     Product, architecture, security, privacy, legal and process docs
spikes/                   Throwaway experiments (not part of the app)
docker-compose.yml        Local services
.github/                  CI and Dependabot
```

Later phases add `apps/worker` (background jobs) and `apps/collab` (whiteboard sync server) beside `apps/web`.

## Environment variables

Copy `.env.example` to `apps/web/.env.local` and fill in values. Every variable is validated in `apps/web/src/lib/env.ts`; the app refuses to start with an invalid value. Never commit `.env` files.

## Working with Claude Code

- Start Claude Code in the repo folder. It reads `CLAUDE.md` automatically.
- If it shows "Not logged in", type `/login`.
- Next.js 16 changes often. `apps/web/AGENTS.md` tells agents to read the docs bundled in `node_modules/next/dist/docs/` before writing Next.js code.
- Work happens one roadmap phase at a time. Ask it to finish with `npm run check` and push.

## Continuous integration

Every push and pull request runs `.github/workflows/ci.yml`: formatting, lint, type check, unit tests, build, end-to-end and accessibility tests (desktop and phone), `npm audit` (fails on high or critical) and a secret scan. GitHub's free minutes for private repositories cover this comfortably.
