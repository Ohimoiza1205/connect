# Hosting plan (Phase 19 prep)

Status: **proposal, nothing deployed, no accounts created.** Prepared 2026-12-21 after the owner chose "Prepare a hosting plan first". Decision record: D-040. Step-by-step list for the owner: `docs/GO_LIVE.md`.

Free-tier numbers below were read from each provider's own pages on 2026-12-21 (sources at the end). Providers change these often, so check them again on the day of sign-up.

## 1. What Connect needs to run

| Part | What it is | Needs |
| --- | --- | --- |
| Web app | Next.js server (`apps/web`) | Always-on Node 22 process, about 0.5 to 1 GB memory |
| Database | Postgres 17 | Durable disk. Class files and student uploads are stored in Postgres (20 MB per file, 500 MB per class quota), so it grows with use |
| Whiteboard sync | Hocuspocus WebSocket server (`apps/collab`) | Always-on process with long-lived WebSocket connections |
| Worker | Calls `/api/jobs/tick` every minute (reminders, erasure, retention, alerts) | Tiny always-on process |
| Video | LiveKit (SFU) | Many UDP ports, high bandwidth. Hard to run well on a small shared server |
| Email | SMTP | Sign-in codes, invites, reminders, alerts |
| HTTPS | Certificates for the app and the sync server | Free from Let's Encrypt via Caddy |

The long-lived WebSockets (whiteboards), the minute-by-minute worker and the file storage in Postgres rule out "serverless only" hosting for most of the app.

## 2. Options compared

| Option | App, sync, worker | Database | Fits Connect? | Main catch |
| --- | --- | --- | --- | --- |
| **A. One Oracle Cloud Always Free Arm server** (recommended) | Docker Compose on one VM | Postgres on the same VM | Yes, all parts in one place | Oracle may reclaim an idle Always Free VM; sign-up asks for a card for identity checks; one server is a single point of failure |
| B. Vercel Hobby + Neon free + a separate host for sync and worker | Vercel functions (app only) | Neon | Partly | Neon free is 1 GB per project and suspends after 5 minutes idle, too small for stored files; sync server and worker still need another always-on host; Hobby plan is meant for personal, non-commercial use |
| C. Self-host everything including LiveKit on the Oracle VM | One VM | Same VM | Technically | Video quality limited by one small server; needs UDP ports and more tuning. Kept as a fallback for video |
| D. Paid VPS (about $5 to $12 a month) | One VM | Same VM | Yes | Costs money every month (D-011 says free tiers first) |

### Option A in numbers (Oracle Cloud Always Free, checked 2026-12-21)

- Arm (Ampere A1) compute: now the equivalent of 2 OCPUs and 12 GB memory in total (Oracle halved this allowance in 2026). Enough for web, sync, worker and Postgres for a private beta.
- 200 GB of block storage in total (boot plus data volumes).
- 10 TB of outbound data a month.
- Reclaim rule: an Always Free instance can be reclaimed if, over 7 days, its 95th percentile CPU, network and memory use are all below 20%. A quiet beta server could hit this. Mitigation: keep the account on a Pay As You Go upgrade (Always Free resources stay free, but reclaim does not apply), or accept the risk and keep off-server backups (GO_LIVE step 9).

## 3. Video calls: LiveKit Cloud free plan

- Build (free) plan, checked 2026-12-21: 5,000 WebRTC participant minutes a month, 100 concurrent participants, 50 GB downstream data, 60 egress minutes.
- 5,000 minutes is about 80 hours of a 1-person call, or about 14 hours of a 6-person meeting a month. Fine for a private beta with a handful of families or one class, not for open sign-ups.
- Next tier (Ship) is $50 a month with 150,000 minutes. Not proposed. If the free minutes run out, the fallback is option C (self-hosted LiveKit on the VM, no minute cap, limited by the server).
- Sign-up may ask for a card.

## 4. Email

- **Now:** Gmail SMTP from the project mailbox (joinconnect.team@gmail.com) with an app password. No domain needed. Gmail limits a normal account to about 500 recipients a day, which is plenty for a beta. The owner creates the app password; Claude never signs into the mailbox.
- **With a domain later:** Resend free (100 emails a day, 3,000 a month) with a verified domain, for better delivery and a proper From address.

## 5. Addresses and HTTPS

- **Now:** free hostnames from sslip.io, which map a name to the server's IP: `203-0-113-7.sslip.io` for the app and `collab.203-0-113-7.sslip.io` for whiteboards (use the real IP). Caddy gets Let's Encrypt certificates for both automatically.
- **Later:** a real domain (D-OPEN-15). Changing over is two settings in `deploy/.env` and a restart, plus updating the Google sign-in redirect if that is on.

## 6. Cost

| Item | Cost |
| --- | --- |
| Oracle Always Free VM, storage, traffic | $0 (a card is on file; Pay As You Go upgrade is optional and still $0 if only Always Free resources are used) |
| LiveKit Cloud Build plan | $0 up to the limits above |
| Gmail SMTP | $0 |
| sslip.io hostnames, Let's Encrypt certificates | $0 |
| Domain (optional, later) | about $10 to $15 a year |
| **Total for the private beta** | **$0 a month** |

Set a budget alert of $1 in the Oracle console so any accidental paid resource is noticed the same day.

## 7. What is already in the repository

| File | Purpose |
| --- | --- |
| `Dockerfile` | One image for the web app, sync server and worker (Node 22, runs as a non-root user) |
| `.dockerignore` | Keeps `.env` files, tests, design files and local data out of the image |
| `deploy/compose.yml` | Postgres, one-off migrations, web, whiteboard sync, worker, Caddy (HTTPS) and daily database backups (14 kept) |
| `deploy/caddy/Caddyfile` | HTTPS and reverse proxy for the app and the sync server |
| `deploy/backup.sh` | The daily `pg_dump` and weekly test restore used by the backup service |
| `deploy/production.env.example` | Every production setting with instructions; copied to `deploy/.env` on the server only |
| `apps/web/scripts/preflight.mjs` | `npm run preflight -w @connect/web` refuses unsafe settings (http addresses, development keys, short or repeated secrets, no email) |

Tested in the build container on 2026-12-21: the image builds, migrations apply to an empty database, the readiness check reports database, whiteboards, jobs and email "ok", the worker's jobs run, Caddy serves HTTPS and upgrades the whiteboard WebSocket, and a backup file is written.

## 8. Risks

1. **Oracle reclaim of an idle VM.** Mitigated by off-server backups and the Pay As You Go option.
2. **Single server.** If it fails, Connect is down until it is rebuilt from a backup (target: within a few hours). Acceptable for a private beta, not for schools at scale.
3. **Files inside Postgres.** Simple now; move to object storage (Cloudflare R2 free tier, 10 GB) before files grow past roughly 50 GB.
4. **LiveKit free minutes.** Admin, Operations shows our own count and warns at 60% and 85% (D-068). One class of 25 for 45 minutes uses 1,125 of the 5,000 minutes, so four such lessons use up a month. The LiveKit dashboard is exact; switch to self-hosted LiveKit if needed.
5. **The virus scanner takes about 1 GB of memory** (D-080), free and on the same server. It misses what its list does not know yet, so keep the beta invite-only.
6. **Legal.** Policies are drafts. A lawyer must review them before anyone outside the family uses Connect (ROADMAP Phase 19 exit criterion), especially the under-13 parental consent flow.

## 9. Recommendation

Option A: one Oracle Cloud Always Free Arm server running `deploy/compose.yml`, LiveKit Cloud free for video, Gmail SMTP for email, sslip.io addresses until a domain is bought. Total $0 a month. Everything the owner has to do is in `docs/GO_LIVE.md`. Nothing goes live until the owner says so.

## Sources (read 2026-12-21)

- Oracle Cloud Always Free resources: docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm
- LiveKit pricing: livekit.com/pricing
- Neon free plan: neon.com/docs/introduction/free-plan
- Vercel Hobby plan: vercel.com/docs/plans/hobby
- Resend quotas: resend.com/docs/knowledge-base/account-quotas-and-limits
