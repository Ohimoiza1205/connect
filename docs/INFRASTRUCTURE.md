# Infrastructure

> Status: proposal for owner review (Phase 00). No infrastructure has been created or purchased. Provider choices are options to confirm in Phase 03 and Phase 19.

## 1. Environments

| Environment | Purpose | Data |
| --- | --- | --- |
| Local | Development via Docker Compose (Postgres, Valkey (Redis compatible, D-018), Mailpit now; MinIO, LiveKit dev server, collab server in their phases) | Synthetic only |
| Preview | Per pull request deployments of the web app (where practical) | Synthetic only |
| Staging | Production-like, full stack, used for acceptance testing | Synthetic only |
| Production | Real users | Real data |

Production data is never copied to other environments.

## 2. Components and hosting options

| Component | Option A: managed-first (recommended start) | Option B: self-hosted on VMs or Kubernetes |
| --- | --- | --- |
| Web app (Next.js) | Vercel, or a container platform (Fly.io, Render, Railway) | Docker on VMs behind a load balancer |
| Worker | Container platform | Docker on VMs |
| Collab server (WebSockets) | Container platform with sticky sessions | Docker on VMs |
| PostgreSQL | Managed (Neon, Supabase, AWS RDS, DigitalOcean) with point-in-time recovery | Self-managed with backups (not recommended early) |
| Redis | Managed (Upstash, Redis Cloud, provider-managed) | Self-managed |
| Object storage | Cloudflare R2 (no egress fees) or S3 | MinIO |
| LiveKit | LiveKit Cloud for beta (fast start, usage-based cost) | Self-hosted LiveKit on VMs with public IPs and UDP (lower marginal cost at scale) |
| TURN | Included with LiveKit (Cloud or embedded TURN) | coturn or LiveKit embedded TURN on 443/TLS |
| Email | Resend, Postmark or Amazon SES | Same (do not self-host SMTP) |
| CDN, DNS, WAF | Cloudflare | Same |
| Observability | Grafana Cloud (free tier early) with OpenTelemetry | Self-hosted Prometheus, Grafana, Loki, Tempo |
| Malware scanning | ClamAV in its own container (D-080) | Same |
| Status page | Self-built page fed by health checks, or a hosted status service | Same |

**Budget rule (D-011):** use free tiers of every service wherever possible. Paid services need an explicit owner decision.

**Recommendation:** managed-first for the private beta to minimise operational burden for a very small team, with everything packaged in Docker and configured through environment variables so that moving to self-hosting (especially LiveKit, the largest cost driver) is a configuration change, not a rewrite. Decision D-OPEN-08.

Note on Vercel: the web app suits Vercel, but the collab WebSocket server, LiveKit and the worker need long-running processes or UDP and should run on a container or VM platform regardless.

## 3. Regions

Start in one region close to most initial users (to be decided based on where the owner's first users are; for users in West Africa and Europe, a European region is a reasonable start). LiveKit media servers can be added in more regions before the web app needs to be.

## 4. Cost model

Because features are not paywalled, cost per active user matters.

| Driver | Behaviour | Controls |
| --- | --- | --- |
| Media (SFU and TURN bandwidth) | Grows with participant minutes and video quality | Simulcast, adaptive resolution, audio-only mode, idle timeouts, self-host at scale |
| Cloud recordings | Storage and processing | Local recording default, quotas, auto-expiry, compression |
| Storage | Files, boards | Quotas, deduplication, lifecycle rules |
| Email | Per message | Digest notifications, preferences |
| Database and compute | Steady | Right-size, autoscale with caps |
| Captions and transcription | Per minute if using a paid speech API | Browser-based or self-hosted models first, opt-in only |

Required before beta: budget alerts at the provider level, a cost dashboard in Admin (Phase 17), and a documented monthly budget ceiling chosen by the owner (D-OPEN-09).

## 5. Operations

- **Infrastructure as code** (Terraform or Pulumi) from Phase 19, or earlier for staging.
- **CI/CD:** GitHub Actions: lint, type check, unit tests, end-to-end tests, accessibility checks, security scans, build images, deploy to staging on merge, manual promotion to production.
- **Migrations:** Prisma migrate run as a deploy step, backwards-compatible changes only (expand then contract).
- **Backups:** managed point-in-time recovery for Postgres; object storage versioning; quarterly restore test.
- **Monitoring and alerts (built in Phase 17, D-038):** `/api/health` (liveness) and `/api/health/ready` (database, video calls, whiteboards, jobs, email) for an external uptime monitor; Admin, Operations shows services, job history, live meetings, classes and storage; alert rules run every 5 minutes from the jobs tick and email the owner once per alert. Logs are JSON lines without personal data. Still to add at launch: an external uptime monitor (a free tier is enough), the host's CPU, memory and error-rate dashboards, provider budget alerts, and a push channel for alerts.
- **Runbooks:** `docs/RUNBOOKS.md` (outage, database restore, media server, whiteboards, jobs, alerts, credentials, abuse, data requests).
- **Status page:** `/status` runs live checks for every service this server has set up; manual incident notes come with hosting.

## 6. Service level targets (initial)

| Service | Target |
| --- | --- |
| Web app availability | 99.5% during beta |
| Meeting join success | 99% of attempts on supported browsers |
| Database RPO / RTO | 15 minutes / 4 hours |
| Support first response | 2 business days during beta |

## 7. Production setup (Phase 19 prep)

Nothing is deployed yet. The proposed free setup is in `docs/HOSTING_PLAN.md` (D-040): one server running `deploy/compose.yml`, LiveKit Cloud for video, Gmail SMTP for email. The owner's steps are in `docs/GO_LIVE.md`. Paid services are proposed with costs and require owner approval before creation.
