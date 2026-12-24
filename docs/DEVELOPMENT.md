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

Open http://localhost:3000 to see the website.

## Setting up accounts (Phase 05, once)

Sign-in needs a database and somewhere for emails to go. With Docker Desktop running:

```
npm run services:up
copy .env.example apps\web\.env.local
```

Open `apps/web/.env.local` and set `BETTER_AUTH_SECRET` to a random value. This prints one:

```
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

Then create the tables and start the app:

```
npm run db:migrate -w @connect/web
npm run dev
```

Go to http://localhost:3000/sign-in and enter any email address. The 6-digit code arrives in Mailpit at http://localhost:8025 (nothing leaves your computer). Without Docker for email, set `EMAIL_TRANSPORT=outbox` and the code is written to `apps/web/.outbox/emails.jsonl`.

### Video calls (Phase 08)

`npm run services:up` also starts a LiveKit media server in development mode. The `LIVEKIT_*` values in `.env.example` already point at it, so copy them into `apps/web/.env.local`. Without them, meeting links still work but say that calls are not set up. Real calls between different computers need a hosted LiveKit server (for example a free LiveKit Cloud project), which only the owner can create.

The call tests use fake cameras and run with the normal end-to-end suite when `LIVEKIT_URL` is set. `LOAD_TEST=1 npm run test:e2e -w @connect/web -- load.spec.ts` runs the 10-person check.

### Whiteboards (Phase 09)

Boards sync through a small server in `apps/collab` (Yjs over WebSocket, saved to the same Postgres database). Add `COLLAB_URL=ws://localhost:1234` and a `COLLAB_SECRET` of at least 32 random characters (`openssl rand -base64 32`) to `apps/web/.env.local`, then run it in a second terminal:

```
npm run collab
```

It reads `apps/web/.env.local` too. Without it, board pages say that whiteboards are not set up. The end-to-end tests start it on their own. Excalidraw's fonts and the PDF reader's files are copied into `apps/web/public/vendor/` when you install, so nothing loads from a CDN.

### Reminders and background jobs (Phase 13)

Reminders before meetings (10 minutes) and due work (24 hours), missed calls and clean-up run when something calls `POST /api/jobs/tick` with a secret. Add a `JOBS_SECRET` of at least 32 random characters to `apps/web/.env.local`, then run the worker in another terminal while the app runs:

```
npm run worker -w @connect/web
```

It calls the app once a minute (`--once` runs it a single time). In production a scheduler can call the same address. Without `JOBS_SECRET` the address does not exist and no reminders are sent.

"Continue with Google" only appears when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set (see `.env.example`). It needs a free OAuth client in your own Google Cloud account (steps in `docs/GO_LIVE.md`, Optional later; the redirect for your own computer is `http://localhost:3000/api/auth/callback/google`). It stays hidden on `*.trycloudflare.com`, whose addresses change. `e2e/google.spec.ts` tries it with a stand-in for Google.

### Connect Admin (Phase 06)

Create the first owner (yourself) once:

```
npm run admin:invite-owner -w @connect/web -- you@example.com
```

Open the printed link, scan the QR code with an authenticator app (Google Authenticator, Microsoft Authenticator or 2FAS) and enter the code. After that, sign in at http://localhost:3000/admin with your email: you need the emailed code (in Mailpit) and the authenticator code. Invite other staff from Admin > Staff.

After pulling changes that add a migration, run `npm run db:migrate -w @connect/web` again.

**Writing a migration:** put `BEGIN;` on the first line and `COMMIT;` on the last, because Prisma otherwise leaves the first half behind when the second fails. And only add. The version before still runs on the new database for a moment, and is what the server goes back to when an update fails. To remove or rename something, first put out a version that does not use it, then remove it in a later one. A new required column needs a default. A unit test checks both (D-060).

### Virus scan of uploads (D-080)

`npm run scanner:up` starts the ClamAV scanner in Docker (about 1 GB of memory, ready after about a minute). Then add `CLAMAV_URL=tcp://localhost:3310` to `apps/web/.env.local`. Without it uploads still work and are marked as not checked. `e2e/virus-scan.spec.ts` brings a small stand-in; with `CLAMAV_TEST_URL=tcp://localhost:3310` it uses the real scanner.

## Everyday commands (run from the repo folder)

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the app with live reload |
| `npm run collab` | Starts the whiteboard sync server (Phase 09) |
| `npm run check` | Formatting, lint, type check and unit tests in one go. Run before pushing |
| `npm run check:full` | The above plus the dependency audit, build and end-to-end tests. Run before work is called ready to merge (needs the local services) |
| `npm test` | Unit tests only |
| `npm run build` | Production build |
| `npm run test:e2e` | End-to-end and accessibility tests against a production build (run `npm run build` first; first time also run `npx playwright install chromium` inside `apps/web`) |
| `npm run format` | Fixes formatting |
| `npm run services:up` / `services:down` | Starts or stops Postgres, Valkey and Mailpit in Docker |
| `npm run db:migrate -w @connect/web` | Applies database migrations locally (and creates a new one after a schema change) |
| `npm run db:reset -w @connect/web` | Wipes the local database and reapplies every migration |

## Repository layout

```
apps/web/                 Next.js app (website, product and admin, one codebase)
  src/app/                Routes (App Router)
  src/components/         UI building blocks (brand, ui)
  src/lib/                Shared helpers (env validation, class names)
  src/app/admin/          Connect Admin pages (staff only)
  src/server/             Server-only code: auth, database, email, age rules, audit log
  src/server/admin/       Staff sign-in, admin queries (metadata only), notifications
  src/server/policy/      Central permission rules (every server action must use them)
  prisma/                 Database schema and migrations
  e2e/                    Playwright end-to-end and accessibility tests
brand/                    Logo files
design/                   Design tokens, mockups and the sign-in prototype
docs/                     Product, architecture, security, privacy, legal and process docs
spikes/                   Throwaway experiments (not part of the app)
apps/collab/              Whiteboard sync server (Hocuspocus), Phase 09
packages/whiteboard-sync/ Excalidraw and Yjs binding, adapted from y-excalidraw (MIT)
docker-compose.yml        Local services
.github/                  CI and Dependabot
```

Later phases add `apps/worker` (background jobs) beside `apps/web`.

## Environment variables

Copy `.env.example` to `apps/web/.env.local` and fill in values. Every variable is validated in `apps/web/src/lib/env.ts`; the app refuses to start with an invalid value. Never commit `.env` files.

## Working with Claude Code

- Start Claude Code in the repo folder. It reads `CLAUDE.md` automatically.
- If it shows "Not logged in", type `/login`.
- Next.js 16 changes often. `apps/web/AGENTS.md` tells agents to read the docs bundled in `node_modules/next/dist/docs/` before writing Next.js code.
- Work happens one roadmap phase at a time. Ask it to finish with `npm run check` and push.

## Continuous integration

GitHub gives a private repository 2,000 free minutes a month. One full run costs about an hour of them, so pushing starts nothing (D-074).

1. While you work: `npm run check` before each push. Push whenever you like, as a backup.
2. When the work is finished: `npm run check:full`.
3. When it is ready to merge: put the label `ready to merge` on the pull request. `.github/workflows/ci.yml` then runs once. First formatting, lint, type check, unit tests, `npm audit` (fails on high or critical) and a secret scan. If all of that passes, the build and the end-to-end and accessibility tests (desktop and phone) against a throwaway Postgres. A pull request that only changes documents skips the second half.
4. After another push, take the label off and put it on again. You can also start a run by hand under Actions, CI, Run workflow.

Merging does not run the checks again. Minutes used so far are on GitHub under Settings, Billing and licensing.
