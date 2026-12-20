# Architecture

> Status: proposal for owner review (Phase 00). Nothing here is final until confirmed in Phase 03 and recorded in `DECISIONS.md`. Library facts were checked on 2026-12-20 and must be re-verified at Phase 03.

## 1. Goals

1. One codebase that a very small team (initially one owner plus Claude Code) can understand and operate.
2. Real-time media and whiteboards that perform well for small and medium groups.
3. Security and privacy built into the data model, not added later.
4. Clear seams so that heavy components (media, whiteboard sync, background jobs) can scale independently when needed.
5. Low fixed cost while usage is small, because features are not paywalled.

## 2. Recommended shape: modular monolith plus three runtime services

```
                 Browser (Next.js client, LiveKit client SDK, Excalidraw + Yjs)
                     |  HTTPS              |  WebRTC (media)       |  WebSocket (board sync)
                     v                     v                       v
  +--------------------------+   +------------------+   +----------------------+
  |  Web app (Next.js)       |   |  LiveKit server  |   |  Collaboration server|
  |  - UI (App Router)       |   |  (SFU + TURN)    |   |  (Yjs over WebSocket)|
  |  - API routes / actions  |   +------------------+   +----------------------+
  |  - Auth                  |          ^ webhooks             |  persists snapshots
  |  - Domain modules        |----------+                      |
  +--------------------------+                                 |
        |            |             |                           |
        v            v             v                           v
   PostgreSQL      Redis      Object storage (S3)  <-----------+
        ^            ^
        |            |
  +--------------------------+
  |  Worker (same codebase)  |  email, notifications, recording processing,
  |  - job queue consumer    |  data exports, deletions, retention sweeps
  +--------------------------+

  Admin console: same Next.js app under /admin with separate auth policy,
  or a separate deployment of the same codebase (decision D-OPEN-05).

  Observability: OpenTelemetry from web, worker and collab server to
  Prometheus/Grafana (metrics), Loki or similar (logs), Tempo or similar (traces).
```

### Why a modular monolith

- One deployable for most logic means one set of migrations, one auth system and simpler debugging.
- Domain modules (`accounts`, `meetings`, `classrooms`, `assignments`, `whiteboards`, `files`, `calendar`, `notifications`, `admin`, `compliance`) have clear internal APIs and do not reach into each other's tables directly.
- Only components with genuinely different runtime needs are separate: the media server (UDP, high bandwidth), the board sync server (many long-lived WebSockets), and the worker (long-running jobs).
- Microservices are explicitly avoided for the initial release.

### How it scales later

| Pressure | Response |
| --- | --- |
| More concurrent meetings | Add LiveKit nodes (horizontal, region-based), or move to LiveKit Cloud |
| Larger meetings | LiveKit simulcast and selective subscription; webinar mode later |
| More board sessions | Scale collab servers horizontally, sticky routing by board ID, Redis pub/sub between nodes |
| Heavy jobs | Add worker replicas; separate queues per job type |
| Database load | Read replicas, connection pooling (PgBouncer), partition audit and event tables |
| Global users | Additional media regions first; web app behind a CDN |
| A module outgrows the monolith | Extract along the existing module boundary (most likely candidates: notifications, recording pipeline) |

## 3. Technology evaluation

The owner's proposed stack is largely sound. Two items need adjustment.

| Area | Proposed | Assessment | Recommendation |
| --- | --- | --- | --- |
| Web framework | Next.js + TypeScript | Mature, strong ecosystem, server components reduce client JS | **Keep** |
| UI | Tailwind + shadcn/ui | Good accessible primitives (Radix), code is owned in repo so it can be restyled away from the default look | **Keep**, with a custom theme in Phase 02 so it does not look generic |
| Real-time media | LiveKit | Open source (Apache 2.0) SFU, good SDKs, self-host or managed cloud, built-in recording (Egress) and server webhooks | **Keep** |
| Whiteboard | Excalidraw | MIT licensed, hand-drawn style, good shape tools, PDF via images. Collaboration in Excalidraw's own app uses its own scene reconciliation, not Yjs; Yjs bindings are community-maintained | **Keep, with a spike** in Phase 03 to confirm stylus quality, pressure, PDF annotation and the Yjs binding. Fallback options below |
| Collaboration | Yjs | Proven CRDT, offline merge, many providers (y-websocket, Hocuspocus) | **Keep**, use Hocuspocus or y-websocket server with Postgres or S3 persistence |
| Database | PostgreSQL | Right default for relational data | **Keep** |
| ORM | Prisma | Strong migrations and types | **Keep** (alternative: Drizzle, lighter and closer to SQL) |
| Authentication | Auth.js | Auth.js became part of Better Auth in 2025 and is now in maintenance mode with Better Auth as the recommended path. It also lacks built-in MFA and admin features | **Change to Better Auth** (open source, self-hosted, data in our Postgres, plugins for 2FA, passkeys, organizations, admin, rate limiting). Confirm in Phase 03 |
| Cache, presence, jobs | Redis protocol (Valkey locally, D-018) | Standard | **Keep**, with BullMQ for jobs (alternative: pg-boss to avoid Redis for jobs early) |
| Object storage | S3-compatible | Portable | **Keep** (Cloudflare R2, AWS S3, Backblaze B2, or MinIO for local) |
| Observability | OpenTelemetry | Vendor-neutral | **Keep** |
| Monitoring | Prometheus + Grafana | Standard, self-hostable | **Keep** (Grafana Cloud free tier is an option early) |
| Packaging | Docker | Needed for LiveKit, collab and worker | **Keep** |
| Testing | Playwright + Vitest | Good fit | **Keep**, plus axe-core for automated accessibility checks |
| CI | GitHub Actions | Good fit | **Keep** |

### Whiteboard alternatives if the Excalidraw spike fails

| Option | Pros | Cons |
| --- | --- | --- |
| tldraw SDK | Excellent ink and stylus feel, built-in multiplayer sync, strong API | Commercial licence required for production use (verify current terms and cost); would conflict with low cost goals |
| Custom canvas on Yjs (perfect-freehand for ink) | Full control, best handwriting quality, no licence issue | Significant build effort; we own every edge case |
| Excalidraw with Excalidraw's own reconciliation over our WebSocket | Uses the upstream-supported path | Less flexible than Yjs, more custom server work |

Recommendation: Excalidraw plus Yjs first, with perfect-freehand style ink as an enhancement if pressure quality is insufficient. Decide after the spike (D-OPEN-04).

## 4. Data model (initial outline)

Core entities, all with `id` (UUID or ULID), `createdAt`, `updatedAt`:

- **User**, Account (OAuth link), Session, Verification, MfaFactor, Profile
- **PolicyVersion** (type, version, effective date, material flag, content hash), **PolicyAcceptance** (user, policy version, timestamp, IP hash, user agent class)
- **Meeting** (host, title, schedule, recurrence rule, settings, status), MeetingParticipant (join/leave times, role), MeetingInvite
- **Classroom**, ClassMembership (role), Announcement, Comment, Material
- **Assignment**, Submission, Grade, Feedback
- **Whiteboard**, WhiteboardSnapshot (versioned), WhiteboardPermission
- **File** (owner, storage key, size, mime, scan status), Recording (meeting, storage key, consent record, expiry)
- **Notification**, NotificationPreference, EmailEvent (delivery status)
- **Report** (abuse), Block
- **StaffUser**, StaffRole, **AuditLog** (append-only), FeatureFlag, SupportTicket
- **DataRequest** (export or deletion, status, timestamps)
- **SignupEvent** and aggregated **UsageMetricDaily** for admin analytics

Separation rules:
- Content tables (messages, boards, submissions, files) are never joined into admin queries.
- Admin analytics read from aggregate tables or a metrics store, not from content.
- Audit log is append-only at the database level (no update or delete grants for the app role).

## 5. Key flows, technically

**Joining a meeting:** client calls `POST /api/meetings/:id/join`. Server checks auth, meeting status, lock, waiting room and permissions, then issues a short-lived LiveKit access token with grants matching the participant's role. Media then flows directly between browser and LiveKit. LiveKit webhooks update participant records.

**Whiteboard sync:** client connects to the collab server with a short-lived signed token from the web app that encodes board ID and permission (view or edit). Server enforces read-only for viewers. Yjs updates are persisted as periodic snapshots plus an update log; snapshots also stored as versions for restore.

**Recording:** local recording uses the browser MediaRecorder and never touches our servers. Cloud recording uses LiveKit Egress to object storage; a worker job registers it, applies retention, and notifies the host.

**Email:** transactional email through a provider (for example Resend, Postmark or Amazon SES) via the worker queue, with delivery webhooks feeding EmailEvent.

## 6. Cross-cutting concerns

- **Authorization:** central policy module (`can(user, action, resource)`) used by every route, server action, and the collab and media token issuers. Tested with a permission matrix derived from `USER_ROLES.md`.
- **Validation:** Zod schemas at every boundary.
- **Rate limiting:** Redis-backed limits on auth, invites, joins, uploads and messaging.
- **Feature flags:** simple database-backed flags managed in Admin initially; evaluate a hosted service later.
- **Internationalisation:** strings externalised from the start; English first.
- **Time:** store UTC; render in the user's time zone; recurrence with RFC 5545 rules.

## 7. Architectural risks

| Risk | Mitigation |
| --- | --- |
| WebRTC behind strict school or corporate firewalls | TURN over TLS on port 443; test on restrictive networks |
| Media costs scale with usage while features are free | Self-hosted LiveKit, simulcast, audio-only fallback, idle meeting timeout, cost dashboards and alerts |
| Excalidraw plus Yjs integration is community-maintained | Spike early, own the binding if needed, fallback options listed above |
| Stylus quality on varied hardware | Test matrix (iPad + Pencil, Android tablets, Windows pen, Chromebook stylus) |
| Single-developer operational load | Managed Postgres, managed Redis, infrastructure as code, runbooks, alerts |
| Next.js and dependency churn | Pin versions, Renovate with grouped updates, upgrade only per documented guide |
