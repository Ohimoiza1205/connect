# Decisions

Architecture and product decision records. Newest decisions take precedence over older ones and over other docs. Format: ID, date, status (Proposed, Accepted, Superseded, Rejected), context, decision, consequences.

## Accepted

### D-001 Documentation-first Phase 00

- **Date:** 2026-12-20
- **Status:** Accepted (owner instruction)
- **Decision:** Phase 00 produces documentation only. No application code, dependencies, services or deployments.
- **Consequence:** Implementation starts in Phase 03.

### D-002 One application, four product areas

- **Date:** 2026-12-20
- **Status:** Accepted (owner instruction)
- **Decision:** Meet, Classroom, Whiteboard and Admin share one account system, navigation, file store and calendar.

### D-003 No subscription feature restrictions

- **Date:** 2026-12-20
- **Status:** Accepted (owner instruction)
- **Decision:** No paid tiers gate features. Published fair-use limits protect infrastructure and apply equally to all.

### D-004 Admin has no access to private content

- **Date:** 2026-12-20
- **Status:** Accepted (owner instruction)
- **Decision:** Admin console exposes operational metadata only. Reported content attached to abuse reports is the documented exception.

### D-005 Context-based product roles

- **Date:** 2026-12-20
- **Status:** Proposed
- **Decision:** No "teacher account" type. Roles are per meeting, class and board. Staff roles are separate.
- **Why:** Matches real use (a teacher is also a participant in other meetings) and keeps the account model simple.

### D-006 Modular monolith

- **Date:** 2026-12-20
- **Status:** Proposed
- **Decision:** One Next.js application with domain modules, plus LiveKit, a Yjs collaboration server and a background worker as separate runtimes. No microservices initially.
- **Why:** Small team, simpler operations, clear extraction seams later. See `ARCHITECTURE.md`.

### D-007 Better Auth instead of Auth.js

- **Date:** 2026-12-20
- **Status:** Accepted (re-verified in Phase 03: Better Auth 1.7 is current, has email OTP, passkeys, two-factor and admin plugins; adopted in Phase 05)
- **Context:** Auth.js became part of Better Auth in 2025 and is now in maintenance mode, with Better Auth as the recommended path. Connect needs MFA, passkeys, session management and admin capabilities.
- **Decision:** Use Better Auth, self-hosted, with data in our PostgreSQL.
- **Consequence:** Re-verify library status and features in Phase 03 before adopting.

### D-008 Excalidraw plus Yjs, subject to spike

- **Date:** 2026-12-20
- **Status:** Superseded by D-017 after the Phase 03 spike
- **Decision:** Start with Excalidraw (MIT) and Yjs. Run a Phase 03 spike on stylus quality, PDF annotation and the community Yjs binding. Fallbacks: custom canvas with perfect-freehand on Yjs, or tldraw (commercial licence).

### D-009 Managed-first hosting for beta

- **Date:** 2026-12-20
- **Status:** Proposed
- **Decision:** Managed Postgres, Redis, storage and (initially) LiveKit Cloud; all components containerised so self-hosting is a configuration change.

### D-010 Keep the name "Connect"

- **Date:** 2026-12-20
- **Status:** Accepted (owner decision)
- **Decision:** Keep "Connect" as the working name. Phase 01 records the trademark and domain risk and proposes a distinctive domain and wordmark so the brand can still be protected.
- **Consequence:** Before any commercial launch, the owner should still run a formal trademark search; the generic name may be hard to register on its own.

### D-011 Free first, built on free tiers (resolves D-OPEN-02 and D-OPEN-09)

- **Date:** 2026-12-20
- **Status:** Accepted (owner decision)
- **Context:** The owner is not building Connect to maximise profit. The first real user is the owner's father and a small circle of family and students.
- **Decision:**
  - Build and run everything on free tiers of hosting, database, storage, media and email services for as long as possible. The monthly budget ceiling is effectively zero until the owner decides otherwise.
  - Free is the default plan and is expected to be what almost everyone uses.
  - A "Pro" plan may exist later. To stay consistent with D-003, Pro must not remove or lock features from Free. Acceptable Pro ideas: higher fair-use limits (storage, recording retention, meeting size) that cost real money to provide, or a voluntary supporter plan. This needs an explicit owner decision before it is built.
- **Consequences:** Architecture choices must fit free-tier limits (see `INFRASTRUCTURE.md`). Self-hosting LiveKit on a free or very low cost VM, or LiveKit Cloud's free allowance, becomes a key Phase 03 and Phase 08 question. Cost dashboards and free-tier usage alerts matter from the start.

### D-012 Minimum age 12 (resolves D-OPEN-06)

- **Date:** 2026-12-20
- **Status:** Accepted (owner decision), with legal follow-up required
- **Decision:** Users aged 12 and over may have accounts.
- **Consequences, must be addressed before any user under the local age of digital consent signs up:**
  - **US (COPPA):** 12-year-olds are under 13, so verifiable parental consent (or a school-authorised consent model) is legally required, plus limits on data use and parental rights to review and delete.
  - **EU and UK:** the age of digital consent is 13 to 16 depending on the country (13 in the UK). Users under it need parental consent for consent-based processing, and the UK Age Appropriate Design Code applies.
  - **Nigeria (NDPA 2023):** treats under-18s as children; parental consent is expected.
  - Product: parent or guardian consent flow, high-privacy defaults for users under 18 (no public profile, no direct messages with unrelated adults outside shared classes, no discoverability), and a teacher or parent supervision model.
  - Until these are built and legally reviewed (Phase 16), private beta accounts are limited to the owner's invited users, and any under-13 user joins only with a parent setting up or approving the account.

### D-013 Private GitHub repository plus local clone (resolves D-OPEN-13)

- **Date:** 2026-12-20
- **Status:** Accepted (owner decision)
- **Decision:** Source lives in a private GitHub repository under the owner's account. The owner clones it to their Windows computer, Claude Code works from the local copy, and changes are pushed to GitHub.

### D-014 Logo A (Ring), blue accent, Inter

- **Date:** 2026-12-20
- **Status:** Accepted (owner chose logo A; palette and type adopted as defaults)
- **Decision:** The Ring mark with the lowercase "connect" wordmark is the Connect logo. Accent #1D5BD6, Inter for interface text. Phase 01 is closed.
- **Consequence:** Domain purchase is still open (D-OPEN-15); Connect stays on a free hosting subdomain until the owner decides.

### D-015 Design system basics

- **Date:** 2026-12-20
- **Status:** Proposed (Phase 02, awaiting owner review)
- **Decision:** Lists and sections instead of cards; Lucide icons (ISC, free); meetings use the dark theme by default with whiteboards on a light canvas; whiteboard toolbar at the top on desktop and at the bottom on tablets and phones; parent consent step in sign up for under-13 users.
- **Consequence:** Phase 03 sets these up as the Tailwind theme and restyled shadcn/ui components, using `design/tokens.json`.

### D-016 Seamless, passwordless sign-in and motion

- **Date:** 2026-12-20
- **Status:** Accepted (owner direction after Phase 02 review, based on two reference videos of polished mobile sign-in flows)
- **What the owner liked:** a sign-in sheet rising over a brand area; soft, roomy inputs; a 6-box verification code that moves to the next box by itself; a branded "checking" animation; a friendly retry ("That code isn't right"); a clear success moment; and a smooth hand-off into a personal greeting on Home.
- **Decision:**
  - One entry point for sign-in and sign-up: "Continue with Google" or an email address. No separate sign-up form.
  - Email sign-in uses a 6-digit code instead of a password. The code also verifies the email, so there is no separate "verify your email" step or banner.
  - New accounts answer one short screen: name and date of birth. Terms acceptance sits under the Continue button ("By continuing, you agree to..."), recorded with version and timestamp. Counsel to confirm this wording is enough (otherwise switch to a checkbox).
  - Under 13: a parent or guardian request step. Under 12: friendly stop, nothing stored.
  - Passwords become optional (can be added later in Settings); passkeys are the recommended second option (P1).
  - Motion principle updated (DESIGN_PRINCIPLES 2a). The logo is the loader.
  - Sign in with Apple is left out for now because it needs a paid Apple developer account (conflicts with D-011).
- **Consequence:** Phase 05 uses Better Auth's email OTP plugin plus Google, then passkeys. Email deliverability becomes critical (free tier email provider with good reputation). Prototype: `design/prototype/signup.html`.

### D-017 Whiteboard: Excalidraw plus Yjs, own sync binding (resolves D-OPEN-04)

- **Date:** 2026-12-20
- **Status:** Accepted (Phase 03 spike, see `spikes/whiteboard/README.md`), pending the owner's stylus test
- **Findings:** Excalidraw 0.18.1 runs on React 19.3; two-way Yjs sync of ink, shapes and moves works; pen pressure is stored per point; no outside requests while drawing. The community binding y-excalidraw (MIT) works but is unmaintained since December 2024 and declares Excalidraw 0.17 only. Excalidraw pulls in Mermaid, which brings 9 high audit findings. PDF import is not built in.
- **Decision:** Keep Excalidraw plus Yjs. In Phase 09: copy the binding into `packages/whiteboard-sync` with credit, update it for 0.18 and add tests; load the board lazily (dynamic import) only on board and meeting pages; self-host Excalidraw fonts; resolve the Mermaid findings with npm overrides or by excluding Mermaid; use pdf.js for PDF pages as images.
- **Fallback:** If the owner finds the stylus feel poor, build our own ink layer with perfect-freehand (MIT) on the same Yjs document. tldraw stays out because it needs a commercial licence (conflicts with D-011).

### D-018 Phase 03 stack and versions

- **Date:** 2026-12-20
- **Status:** Accepted
- **Decision:**
  - npm workspaces, app in `apps/web`. Node 24 LTS locally and in CI (`.nvmrc`), engines `>=22.12`.
  - Next.js 16.5 (App Router, cache components), React 19.3, TypeScript 5.9 in strict mode. TypeScript 7 (native) is skipped for now because Next.js and its tooling still target 5.x.
  - Tailwind CSS 4.3 with our tokens as CSS variables; class-variance-authority, clsx and tailwind-merge for component variants; zod 4 for validation and environment parsing.
  - Inter and JetBrains Mono self-hosted through Fontsource, so pages make no requests to Google (privacy, and fits `font-src 'self'`).
  - Tests: Vitest for logic, Playwright plus axe-core for end-to-end and accessibility. ESLint (Next config) and Prettier.
  - Local services through Docker Compose: PostgreSQL 17, Valkey 8 (open source, BSD licensed, drop-in for Redis) and Mailpit for catching email. MinIO, LiveKit and the collaboration server join in their own phases.
  - Prisma is not installed yet. It arrives in Phase 05, pinned to 7.x because Better Auth supports Prisma up to 7 (Prisma 8 is still a release candidate).
  - CI on GitHub Actions (free for private repositories within monthly minutes): format, lint, typecheck, unit tests, build, end-to-end tests, `npm audit --audit-level=high` and gitleaks secret scanning.
  - Dependabot: weekly, grouped minor and patch updates only. Major upgrades are done by hand in a planned change, because they need reading release notes.
- **Dependencies added and why:** next, react, react-dom (app framework); tailwindcss and @tailwindcss/postcss (styling with tokens); class-variance-authority, clsx, tailwind-merge (component variants); zod (validation); @fontsource-variable/inter and jetbrains-mono (self-hosted fonts); typescript, @types/* (types); eslint, eslint-config-next, prettier (code quality); vitest (unit tests); @playwright/test, @axe-core/playwright (end-to-end and accessibility tests). The whiteboard spike has its own isolated dependencies in `spikes/whiteboard` that are not part of the app.

### D-019 Content Security Policy now, nonces in Phase 05

- **Date:** 2026-12-20
- **Status:** Accepted
- **Decision:** Ship strict security headers from day one (CSP with `default-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`, HSTS in production, COOP, Permissions-Policy limiting camera, microphone and screen share to our own origin). Scripts currently allow `'unsafe-inline'` because the holding page has no user content and Next.js needs inline bootstrap scripts. In Phase 05, before any user data or sign-in exists, switch to per-request nonces with `'strict-dynamic'` through the Next.js proxy.
- **Consequence:** A Phase 05 exit criterion: no `'unsafe-inline'` in `script-src`.

### D-020 Public website approach (Phase 04)

- **Date:** 2026-12-20
- **Status:** Accepted, pending owner review
- **Decision:**
  - The website lives in the same Next.js app (`apps/web`, route group `(site)`), not a separate site, so it shares tokens, components and security headers.
  - Page text and policies are TypeScript content files (`src/content/`), not a CMS or Markdown pipeline, so no new dependencies were added. Policies are structured (sections, version, dates, `reviewed` flag) and unit-tested for draft status and banned claims.
  - Every policy shows version, "Not in effect yet" and a "Draft, pending legal review" notice (WEB-01). `reviewed: true` may only be set after a lawyer approves, recorded here.
  - No cookies, analytics, third-party scripts or remote fonts, so no cookie banner (WEB-05, PRIV-08). End-to-end tests enforce this.
  - The status page runs real checks per request (WEB-04). Today only the app server exists; other components are listed as "Not launched" and gain checks in the phases that build them.
  - Contact and security addresses come from `CONTACT_EMAIL` and `SECURITY_EMAIL` settings, read at build time for static pages. The owner chose joinconnect.team@gmail.com as the public address (resolves D-OPEN-16); it is the default for `CONTACT_EMAIL`.
  - Product screenshots are Phase 02 mockups, always captioned as mockups with sample data. Features are all labelled "Planned".
  - Sign-up and sign-in pages are left out until Phase 05, rather than shipping placeholders.
  - Nothing is deployed (CLAUDE.md rule 7). Hosting choice remains D-OPEN-08.

### D-021 Every page rendered per request, with nonce CSP (amends D-018 and D-019)

- **Date:** 2026-12-20
- **Status:** Accepted
- **Context:** D-019 required removing `'unsafe-inline'` from `script-src` before sign-in exists. Nonces only work when each page is rendered per request. Next.js cache components and partial prefetching (D-018) prerender static shells that cannot carry a per-request nonce. Next's experimental `sri` option was tried: it hashes the bundled script files but not Next's inline bootstrap scripts (16 CSP violations, pages did not hydrate).
- **Decision:** Remove `cacheComponents` and `partialPrefetching`. The root layout calls `connection()` so every page renders per request. `src/proxy.ts` sets a fresh nonce and a CSP with `'nonce-...' 'strict-dynamic'` and no `'unsafe-inline'` for scripts. API routes and `/.well-known` keep a fixed, locked-down policy from `next.config.ts`. `style-src` still allows inline styles (needed by Next and React for style attributes; much lower risk than scripts).
- **Consequence:** Slightly more server work per page view, which is fine at our scale. Revisit if Next.js adds nonce support to prerendered shells.

### D-022 Accounts and sign-in (Phase 05)

- **Date:** 2026-12-20
- **Status:** Accepted, pending owner review
- **Decision:**
  - Better Auth with its email one-time-code plugin: one screen for sign-in and sign-up, 6-digit codes, valid 10 minutes, 5 tries, stored hashed. Code emails limited to one per 30 seconds and 5 per hour per address, plus per-IP limits stored in the database. Sessions last 30 days; deleting an account needs a sign-in within the last 15 minutes.
  - Google sign-in is built but only switches on when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set, so nothing half-working is shown.
  - Date of birth is asked as month and year only (data minimisation). Age is worked out conservatively (birthday counted at the end of that month). Under 12: the account and every record about it are erased at once and nothing is kept except an anonymous count. Age 12: the account waits until a parent or guardian approves through an emailed link valid for 7 days; declining erases the account. Under 18 is marked as a minor for stricter defaults in later phases.
  - Every sign-up records the Terms and Privacy Policy versions accepted, with a fingerprint of their text.
  - Account deletion: signs out everywhere, 30-day grace period, signing in again offers "Keep my account". The job that erases accounts after 30 days is built in Phase 16 (FEATURE_MATRIX ACC-08).
  - Security log (`audit_event`) for sign-ins, sign-outs, profile, session and deletion changes. IP addresses are truncated (IPv4 to /24, IPv6 to /48) before storing.
  - Email goes through SMTP (Mailpit locally). An `outbox` transport writes emails to a local file for tests; it is refused on any real host.
- **Risks:** Email approval by a parent may not meet COPPA's "verifiable parental consent" bar for under-13 users; a lawyer must confirm before any under-13 person signs up (ties to D-012). A real email provider with good deliverability is needed before launch (Gmail SMTP limits are low).
- **Dependencies added and why:** better-auth 1.7.31 (sign-in, sessions, codes, rate limits); @prisma/client, @prisma/adapter-pg and prisma 7.10.1 (database access and migrations, per D-018); nodemailer 10.6.8 and @types/nodemailer (sending email over SMTP). npm override `effect` 3.22.6 fixes a high-severity ReDoS advisory pulled in by Prisma's config package. End-to-end tests use `pg`, which comes with @prisma/adapter-pg.
- **Deferred:** optional password (ACC-04), MFA and passkeys (ACC-07), avatar upload, data export (ACC-09).

### D-023 Connect Admin (Phase 06)

- **Date:** 2026-12-20
- **Status:** Accepted, pending owner review
- **Context:** The owner chose to keep the roadmap order (admin console before a meeting slice), which answers D-OPEN-10.
- **Decision:**
  - Same codebase and deployment, under `/admin` (resolves D-OPEN-05 for now). A separate subdomain can be added at deployment without code changes. Optional `ADMIN_IP_ALLOWLIST`; admin pages are `noindex` and `no-store`.
  - Staff accounts are their own tables (`staff_member`, `staff_session`, `staff_invite`), not Better Auth users, so a product account can never become a staff account by mistake (ADM-AC-01).
  - Staff sign-in always needs two factors: a 6-digit code emailed to the staff address and a code from an authenticator app (TOTP, RFC 6238, written in `src/server/totp.ts` and tested against the RFC vectors rather than adding a library). Codes cannot be reused. The authenticator secret is encrypted with AES-256-GCM using a key derived from `BETTER_AUTH_SECRET`.
  - Staff sessions: 8 hours absolute, 30 minutes idle, cookie limited to `/admin`, `SameSite=Strict`. Inviting, changing roles, removing staff and marking an account for deletion need a fresh authenticator code. Role changes and removal end that person's sessions at once.
  - Roles and permissions follow USER_ROLES.md section 3 in `src/server/policy/staff.ts` (deny by default). Pages call `requireStaff(action)`; refusals return 403 via Next's `forbidden()` (experimental `authInterrupts`) and are logged.
  - The first owner is created with `npm run admin:invite-owner -w @connect/web -- email`, which prints a one-time link. Owners invite everyone else from Admin.
  - Content boundary (ADM-AC-07): all admin reads of people's data use explicit field lists, and a unit test classifies every database model and fails if admin code touches anything not marked as metadata.
  - The audit log gains `actorKind` and `reason`, and a database trigger blocks any edit of audit rows. Deleting rows stays possible only for erasing a person (under-12 rule, future retention jobs).
  - Account actions: pause (sessions ended, the person sees a paused page), reactivate, sign out everywhere, mark for deletion (starts the 30-day grace period). Each needs a reason of at least 5 characters. Permanent deletion is not offered in Admin.
  - Registration notifications: off or one email per new account (name and email only), disclosed in the Privacy Policy (now draft 0.3). A daily digest waits for a scheduler.
  - Times in Admin are shown in UTC, labelled.
- **Not done yet:** passkeys or security keys for Owner and Administrator (ADM-AC-02 asks for them; TOTP is used until Phase 16 adds WebAuthn), suspicious sign-in detection, live meetings and infrastructure dashboards (Phases 08 and 17).
- **Dependencies added and why:** qrcode 1.5.4 and @types/qrcode (QR code for setting up the authenticator app, rendered as SVG on the server).

### D-024 Connect Admin is owner-only

- **Date:** 2026-12-20
- **Status:** Accepted (owner: "just let it be limited to me only")
- **Decision:** Only the owner uses Connect Admin. Inviting other staff is switched off (`STAFF_INVITES_ENABLED = false` in `src/server/admin/constants.ts`): the Staff page shows no invite form and the server action refuses. The first owner is still created with `npm run admin:invite-owner`, which refuses when an owner exists. The six-role system stays in the code and its tests stay, so switching staff back on later is a one-line change plus a new decision record.
- **Consequence:** If the owner loses their authenticator, recovery is through the setup script with `--force` on a machine with database access. A self-service portal for schools or families to manage their own people is a separate, later idea (around the Classroom phases), not part of Admin.

### D-025 How people meet: links, direct calls, lobby, plain UI

- **Date:** 2026-12-20
- **Status:** Accepted (owner asked Claude to decide: "I need you to decide... I need an actual realistic industry standard ui")
- **Decision:**
  1. Meetings are links, as in Google Meet and Microsoft Teams. **New meeting** starts one now and gives a link to share. **Schedule** creates one for later, with a calendar invitation (.ics). The link stays the same for that meeting.
  2. A **Call** button on a person starts a 1:1 call that rings them, as in Teams. If they do not answer, it ends as a missed call.
  3. No passcode by default. Meeting links are long and unguessable. A host can turn on a passcode for a single meeting.
  4. Lobby: people invited to the meeting and signed-in members of the host's organization join directly. Everyone else (guests and people who were not invited) waits in a lobby until a host or co-host admits them. The host can change this per meeting (everyone waits, or everyone joins directly) and can lock a meeting.
  5. The call interface follows today's industry standard (Teams, Meet, Zoom): dark stage, bottom toolbar with icon buttons and labels, side panels for chat and people, host controls in the people panel. Static and plain: no playful styling and no decorative motion. This narrows the motion part of D-016 for in-call screens.
- **Consequence:** The ideas page options are withdrawn. "Organization" membership needs a model before the lobby rule can use it; until then, "invited" and "signed in with an account" stand in for it. Direct calls (MEET-09) need presence and ringing, planned for Phase 08.

### D-026 Feature tips and background effects

- **Date:** 2026-12-20
- **Status:** Accepted (owner asked for pop-up tips with "OK" and "don't show again", and for background blur and backgrounds like Meet and Zoom)
- **Decision:**
  1. Feature tips: a small card that points at the control it describes, with **OK**, **Show me** and a **Don't show tips again** checkbox. Shown in the app and during calls. Rules: at most one tip per call and one per day in the app, never in the first two minutes of a call, never while the person is speaking, presenting or a host action is pending, never the same tip twice, and never to someone who turned tips off. The choice is stored on the account and can be changed in Settings. Tips are information only, never upgrade prompts (D-011).
  2. Backgrounds: none, slight blur, blur, a small set of built-in images and the person's own upload, chosen before joining or from More in a call, with an option to keep it for every call. Processing runs on the person's device (LiveKit track processors, evaluated in Phase 08), so no extra video leaves the device. This moves AV-04 from Phase 14 to Phase 08. Noise reduction (AV-03) stays in Phase 14 unless the browser's built-in noise suppression is enough.
- **Consequence:** Tips need a small catalogue and a per-account "seen" list (Phase 07 for app tips, Phase 08 for call tips). Background effects need a device performance check: on slow devices Connect offers blur only, or turns effects off with a plain message.

### D-027 Phase 07 meetings: links, invitations and what waits for Phase 08

- **Date:** 2026-12-20
- **Status:** Accepted (owner: "Build... make every good engineering decision")
- **Decision:**
  1. Meeting codes are 10 random letters as `abc-defg-hij` (no letter "l"), about 46 bits, generated with `crypto.randomInt` and unique in the database. Links are `APP_URL/m/<code>`. The join box accepts a link or a code with or without dashes.
  2. Scheduling stores the first start in UTC plus the host's IANA time zone. Repeats (daily, weekdays, weekly) keep the same local time across daylight saving changes. Times skipped by a daylight saving change move forward. Our own small helpers, no date library.
  3. Invitations are plain emails with an RFC 5545 calendar invite (METHOD:REQUEST, sent through nodemailer's `icalEvent`), so mail apps offer Add to calendar. Edits raise SEQUENCE and resend; removed invitees and cancellations get METHOD:CANCEL. One-off meetings use UTC times; repeating ones use TZID with the IANA name (works in Google Calendar and Apple Calendar; older Outlook may want VTIMEZONE blocks, to check in Phase 18).
  4. Who gets in is a pure policy function (`joinRoute`) with tests. Passcodes are hashed with scrypt; a correct one sets an HMAC cookie scoped to that meeting link, tied to the passcode hash so changing the passcode revokes it. Ten wrong tries in 15 minutes from one network pause attempts, counted from the audit log.
  5. Meeting titles and invite lists are content: Connect Admin never reads them (content-boundary test updated). The audit log stores only ids and counts, never titles or addresses.
  6. The meeting link page works now for hosts, invitees, other signed-in people and guests, and says clearly that the call itself arrives in Phase 08. Its buttons are disabled and labelled "coming soon" (rule 2).
  7. "Basic files" moves out of Phase 07 to the Classroom and chat phases (11 and 13), where uploads are first needed, so upload safety is built once.
- **Dependencies:** none added.

### D-028 Phase 08: video calls on LiveKit

- **Date:** 2026-12-20
- **Status:** Accepted (owner: "Build it all", engineering calls delegated)
- **Decision:**
  1. Media goes through LiveKit (SFU). Locally and in CI a LiveKit server runs in development mode (Docker image `livekit/livekit-server:v1.14.1`, also in `docker-compose.yml`). For real use the owner needs a free LiveKit Cloud project (5,000 minutes a month, 100 people at once on the free Build plan) or a self-hosted server. Nothing is deployed.
  2. Our own call interface on `livekit-client` (no prebuilt component kit), so it matches the approved plain design (D-025) and stays small.
  3. The lobby lives in our database (`meeting_attendee`): the browser asks to enter, waits, and gets a 10-minute media token only once admitted. Guests are recognised by a random key in an HttpOnly cookie, stored only as a hash. Removed people cannot rejoin that meeting. At most 100 people can wait at once.
  4. Tokens let people publish camera, microphone and screen and send data, but not change their own name, role or metadata, so a guest cannot pose as the host. Host controls (admit, deny, mute, remove, lock, end) run on the server through LiveKit's API after checking the host on every request; removals, locks and endings are in the audit log.
  5. In-call chat and raised hands travel over LiveKit's data channel and are never stored. The privacy policy draft (0.5) says so.
  6. Background effects use `@livekit/track-processors` (MediaPipe selfie segmentation). The model and WebAssembly files are served from our own site (copied at install, model committed), so no third-party CDN sees users' IP addresses. The CSP adds `'wasm-unsafe-eval'` for this; JavaScript eval stays blocked. Effects are remembered per device only if the person asks.
  7. Exit check: a 10-person call with cameras on stayed up and every person joined in under 0.6 seconds on a local server (`LOAD_TEST=1` runs `e2e/load.spec.ts`). Real-network numbers need the hosted server.
  8. Moved out of Phase 08: ringing 1:1 calls (MEET-09) to Phase 13 with live notifications; screen sharing and a speaker view stay in Phase 10; co-hosts in Phase 14.
- **Dependencies added:** `livekit-client` 2.26.3 (browser media), `livekit-server-sdk` 2.21.0 (tokens and host controls), `@livekit/track-processors` 0.9.1 (background effects; brings `@mediapipe/tasks-vision`). All Apache 2.0.

### D-029 Phase 09: whiteboards

- **Date:** 2026-12-21
- **Status:** Accepted (owner: "Build it all", engineering calls delegated)
- **Decision:**
  1. Excalidraw 0.18 plus Yjs, as D-017 planned. The y-excalidraw binding (MIT) is adapted into `packages/whiteboard-sync` with credit, typed for 0.18, with tests; fixes: viewers never write, shared images are never deleted by one person, remote changes stay out of local undo, Cmd+Z works on Mac.
  2. Sync server: Hocuspocus 4 in `apps/collab`, a separate small Node service as `ARCHITECTURE.md` planned. It saves each board's Yjs state to Postgres (`board.state`) 2 seconds after drawing stops and at least every 10 seconds, plus an automatic version every 10 minutes of drawing (last 30 kept; last 50 saved versions kept).
  3. Access: the web app checks every board on the server and signs a 5-minute ticket (HMAC with `COLLAB_SECRET`) naming the board and view or draw. The sync server refuses other boards, expired or forged tickets, pages from other sites (Origin check) and applies nothing from viewers. When sharing changes, the web app asks the sync server to drop that board's connections; browsers reconnect with a fresh ticket.
  4. Sharing is by link, for signed-in people only: off (default), view or draw. People who open the link are listed for the owner, who can give one person another role or remove them. Turning the link off stops everyone but the owner. Boards you cannot open look the same as boards that do not exist. No sharing by email yet: it would reveal which addresses have accounts; revisit with Classroom (Phase 11).
  5. Meeting boards: one per meeting, created on first open, owned by the host. People admitted to the call can draw unless the host turns that off. The host opening it opens it for everyone (sent over the call's data channel, accepted only from the host's server-signed role). After the call it is in the host's Boards list only.
  6. PDF and image import happens in the browser (pdf.js, at most 30 pages, about 1400 pixels wide, JPEG) and the pictures are stored in the board. Fine for lessons; large files move to proper file storage in Phase 11.
  7. Self-hosted assets: Excalidraw fonts and pdf.js files are copied into `public/vendor` at install. Excalidraw also lists a CDN copy of each font after ours; our CSP (`font-src 'self'`) makes the browser drop those, so no request leaves for the CDN (the end-to-end test checks this). The sync server's address is added to `connect-src`.
  8. Mermaid audit findings fixed with npm overrides (`lodash-es` 4.18.1, `@mermaid-js/parser` 1.2.1, `nanoid` 3.3.20); `npm audit --audit-level=high` is clean.
  9. Exit checks: live sync under 1 second locally (end-to-end test). The stylus matrix needs the owner's devices (D-017 still pending). Multiple pages (WB-09) moved to Phase 11.
- **Dependencies added:** `@excalidraw/excalidraw` 0.18.1 (MIT), `yjs` 13.6.33 and `y-protocols` 1.0.7 (MIT), `@hocuspocus/provider` and `@hocuspocus/server` 4.11.0 (MIT), `fractional-indexing` 3.2.0 (CC0, same version Excalidraw uses), `pdfjs-dist` 6.5.438 (Apache 2.0), `pg` 8.23.1 (MIT, sync server database access). Test only: `ws` 8.23.4, `@types/pg`, `@types/ws`.

### D-030 Phase 10: screen sharing and annotations

- **Date:** 2026-12-21
- **Status:** Accepted (owner: "Build it all", engineering calls delegated)
- **Decision:**
  1. Sharing uses the browser's own picker (screen, window or tab) through LiveKit. Our own tab is left out of the picker to avoid a mirror effect. Tab or system sound is offered where the browser supports it. Phone browsers have no screen picker, so the button is hidden there.
  2. One presenter at a time, as in Meet: the newest share takes the stage and the previous presenter's share stops with a notice. Video moves to a strip beside the shared screen, like the meeting whiteboard. A Speaker view (one large tile) is added on computers.
  3. Who can share: everyone (default) or only hosts. Stored on the meeting (`meeting.screenShare`), set in the scheduling form and in the call's People panel. It is enforced in the server-signed media token (`canPublishSources`), and a change during the call updates everyone's permissions through LiveKit's server API, which also ends shares no longer allowed. The host can stop anyone's share (the server mutes the track; the browser then ends it). Changes are in the audit log.
  4. Annotations: a pen in 5 colours drawn over the shared image, sent as small data messages (coordinates scaled to the image, at most 400 numbers per message, at most 400 strokes kept). The presenter and hosts can always draw; others only when the presenter allows it. Receivers check the rules, so a participant cannot draw when not allowed. Nothing is stored; drawings vanish when the share ends; people who join later see new drawings only. A browser cannot draw on the presenter's real screen, so the presenter sees drawings on their preview, and the UI says so.
  5. CI note: the GitHub runner for a private repo has 2 CPU cores. Call tests keep cameras or background effects off unless they test them; `taskset -c 0` reproduces the runner locally.
- **Dependencies added:** none.

### D-031 Phase 11: classrooms

- **Date:** 2026-12-21
- **Status:** Accepted (owner: "Build it all", engineering calls delegated)
- **Decision:**
  1. Classes have an owner teacher, co-teachers and students (`class_member`). Every page, action, upload and download checks membership and the class policy on the server; people outside a class get "not found", so a class's existence is not revealed.
  2. Joining: a 7-character code (no look-alike characters) or a join link, both needing a press so link previews never join anyone. Wrong codes are limited to 20 an hour per person (in memory per server process until Redis arrives). Teachers can require approval and reset the code. Email invitations are bound to the invited address (a forwarded link does not work for someone else), skip approval and expire after 14 days.
  3. Stream: announcements and class comments. Students may comment by default and post only if the teacher allows it. Authors and teachers can delete posts and comments.
  4. Classwork materials: links (http and https only, opened with noopener), whiteboards the teacher owns (teachers edit, students view, through the class, without turning on link sharing) and files.
  5. Files are stored in Postgres (`file_blob`) for now, at most 20 MB each and 500 MB per person. This keeps the free, single-database setup; object storage (R2 or S3) replaces it before launch. Uploads are accepted only when the file's first bytes match an allowed type (PDF, pictures, Word, Excel, PowerPoint, text, CSV). Downloads use the checked type, `nosniff`, a sandboxing CSP and attachment disposition (pictures inline). There is no malware scanner yet: the UI says so and FILE-02 stays "In progress".
  6. The class meeting is a standing meeting (`kind = "class"`) hosted by the class owner. Active class members count as invited, so they skip the lobby; guests without an account cannot join. The class page shows when it is live. Co-teachers get host powers with co-hosts in Phase 14.
  7. Archived classes are read-only for everyone (policy rule) until the owner restores them. Only the owner can delete a class (typing its name), which removes its posts, materials and files.
  8. Multiple board pages (WB-09) move to Phase 12, where students hand in boards.
- **Dependencies added:** none.

### D-032 Phase 12: assignments, submissions and grading

- **Date:** 2026-12-21
- **Status:** Accepted (owner: "Build it all", engineering calls delegated)
- **Decision:**
  1. An assignment has a title, optional instructions, points (1 to 1000, or none for ungraded work), an optional due time entered in the teacher's time zone, and a late-work switch. Teachers attach files, links and their own whiteboards (students view them through the class).
  2. Each student has one submission per assignment (`draft`, `turned_in`, `returned`) holding a typed answer and up to 20 items (files, links, or a new whiteboard made for the assignment, which their teachers can view). "Turn in" with nothing attached reads "Mark as done". Work can be changed only as a draft; Unsubmit brings it back while turning in is still allowed. Late work is flagged from the turn-in time and recomputed if the due time changes; with late work off, turning in after the due time is refused on the server.
  3. Grading keeps two copies: the teacher's working grade and feedback, and the returned grade and feedback that the student sees. "Save draft" changes only the first; "Return to student" copies it over. Students never see a draft grade.
  4. Private comments sit on one student's submission and are visible only to that student and the class's teachers; 60 per 10 minutes per person.
  5. The gradebook shows every active student and assignment (drafts in italics). CSV export is teachers only, works in archived classes, and neutralises cells that a spreadsheet would run as formulas.
  6. Rubrics (ASG-07) are deferred; multiple board pages (WB-09) are deferred to Phase 20, because a separate board per assignment covers handing in drawings. Due-date reminders and notifications are Phase 13.
- **Dependencies added:** none.

### D-033 Phase 13: messages, notifications, calendar and ringing calls

- **Date:** 2026-12-21
- **Status:** Accepted (owner: "Build it all", engineering calls delegated)
- **Decision:**
  1. Notifications are rows written when something happens (announcement, new assignment, returned work, private comment, join request, meeting invitation, message, missed call, reminders). A person is never notified about their own action, and nothing reaches someone who blocked the actor. Each type has an email default; people change it in Settings, Notifications. Emails carry a signed unsubscribe link (HMAC of person and type) and RFC 8058 one-click headers. Opening the link changes nothing until the button is pressed, so mail scanners cannot unsubscribe people. Message emails are held back for 30 minutes while an earlier one is unread. Emails are sent after the action finishes so a mail failure never breaks it.
  2. Calendar: a two-week agenda of scheduled meetings (repeats expanded in the host's time zone) and due work in active classes. The private feed address holds a random secret stored as SHA-256; it can be reset or turned off and includes no email addresses.
  3. Reminders and clean-up run from `POST /api/jobs/tick`, protected by `JOBS_SECRET` and claimed per reminder in the database (`reminder_sent`), so any number of callers is safe. `npm run worker` calls it every minute; in production a scheduler can. Meetings get a reminder 10 minutes before, due work 24 hours before (only students who have not turned it in). Notifications are kept 90 days.
  4. Direct messages are one-to-one. People who share an active class can always message each other; adults can also start with an adult's email address (work use); people under 18 are reachable only through a shared class. Blocks stop messages and calls in both directions, silently. Reports keep the reason, a note and, only if the reporter ticks the box, the last 10 messages from the reported person; Admin shows reports to owner, administrator and trust and safety roles (`handle_reports`) and nothing else from conversations. Messages refresh every 4 seconds while the page is visible; live push waits for Valkey in a later phase.
  5. Ringing calls create a private meeting (`kind = "call"`, no guests) with the callee invited, so they skip the lobby. The callee sees an "is calling" dialog anywhere in the signed-in app (checked every 3 seconds) with a browser-made ring tone; unanswered calls become missed after 45 seconds and send a missed-call notice. The caller sees ringing, declined or no answer.
  6. Saved meeting chat (COM-01) stays unsaved by design; conversations that should last belong in Messages.
- **Dependencies added:** none.

### D-034 Phase 14: co-hosts, participant permissions, breakout rooms, noise suppression, E2EE

- **Date:** 2026-12-21
- **Status:** Accepted (owner: "Build it all", engineering calls delegated)
- **Decision:**
  1. Co-hosts: the host can make any signed-in participant a co-host (guests cannot be, so every host control still needs a session). Class teachers join their class meeting as co-hosts. Co-hosts can admit from the lobby, mute, stop video, remove, lock, change permissions, open the whiteboard and run breakout rooms. Ending the meeting and choosing co-hosts stay with the host. The role lives in `meeting_attendee.role` and is pushed into the server-signed LiveKit attribute, so call screens can trust it.
  2. Participant permissions (meeting columns `chatAllowed`, `unmuteAllowed`, `cameraAllowed`, plus the existing `screenShare`). Microphone, camera and screen are enforced by LiveKit's `canPublishSources`, updated live for everyone in every room, so LiveKit stops a track the new setting forbids. "Allow to talk" (`talkAllowed`) lets one person speak while unmuting is off. Chat is not a media track: with chat off, the call screen hides the box and every receiver drops chat from non-moderators. A modified browser could still send chat to people with modified browsers; nobody else sees it. Accepted until chat moves to a server relay.
  3. Breakout rooms: each room is a separate LiveKit room (`<meetingId>-b<n>`); the database records who is where (`meeting_attendee.breakout`, `meeting.breakoutCount`, optional `breakoutEndsAt`). Moving someone saves the room, then a server data message (no sender, so it cannot be faked by a participant) tells their screen to ask `/enter` again and reconnect. Up to 50 rooms, assigned at random and evenly, or by hand. Hosts and co-hosts can join any room and message all rooms. Rooms with a timer are closed by the jobs tick. People admitted while rooms are open start in the main room. The meeting whiteboard belongs to the main room. Chat is per room.
  4. Noise suppression (AV-03) uses the browser's built-in noise suppression, on by default, with a switch in Effects remembered on the device. No machine-learning denoiser is added (Krisp-style models are paid or heavy); revisit if users report noisy calls.
  5. End-to-end encryption, evaluated and **not turned on**. LiveKit supports E2EE with insertable streams and a shared key. Trade-offs: the key must be shared out of band (we would hand it out from our server, which weakens the guarantee unless keys are derived per device), recording, captions and server features cannot see media, Safari support depends on version, and CPU cost rises on old laptops. Media is already encrypted in transit (DTLS-SRTP). Plan: offer an opt-in "end-to-end encrypted" switch for small meetings in a later phase, with recording and captions disabled, and only claim E2EE where it is on (SEC-21).
  6. Load results: Phase 08 showed a 10-person call with cameras on, everyone joining in under 0.6 seconds on a local server (`LOAD_TEST=1`, `e2e/load.spec.ts`). Phase 14 checks moves of people between rooms in real calls (`e2e/controls.spec.ts`, each move reconnects in about one second locally). Real capacity numbers (the roadmap's exit criterion) need the hosted LiveKit server and are an owner task at launch; LiveKit publishes about 150 camera participants or 3,000 viewers per 16-core node.
- **Dependencies added:** none.

### D-035 Phase 15: recording on the device, recording notices, on-device captions

- **Date:** 2026-12-21
- **Status:** Accepted (owner: "Build it all", engineering calls delegated). Legal wording pending review.
- **Decision:**
  1. Recording (REC-01) happens in the host's or co-host's browser: the call tab (through the browser's own picker, so the browser also shows that it is capturing) plus everyone's sound mixed with Web Audio, recorded with MediaRecorder (WebM VP9/Opus, MP4 fallback) and saved to their computer. Nothing is uploaded, which keeps storage cost at zero (D-011) and removes the largest privacy risk. One recording per meeting at a time, claimed atomically.
  2. Notices (REC-03, PRIV-07, LEG-07): the browser asks the server first, and only records after the server has told every room. Everyone sees a "This meeting is being recorded" dialog with Leave meeting and OK, and a permanent "Recording" label; people about to join see the notice on the join screen. `meeting_recording` keeps who, which meeting, and start and end times. Closing the page sends a stop; the jobs tick clears notices older than 12 hours. Moving rooms saves the recording first.
  3. Captions (REC-04) use the Web Speech API with `processLocally` only, so speech audio never leaves the speaker's device and no speech vendor is involved. Each person captions their own microphone while anyone in their room has captions on, and sends text over the data channel; nothing is stored. Browsers without on-device recognition (today mainly non-Chrome browsers) still show everyone else's captions. A cloud speech fallback was rejected: it would send audio to the browser maker.
  4. Transcripts (REC-05): while recording with captions on, finished caption lines are saved as a text file next to the recording.
  5. Cloud recording (REC-02) and playback inside Connect (REC-06) wait for launch hosting: they need object storage, LiveKit Egress and retention rules. Labelled "not started" in the feature matrix.
  6. DPIA draft in `docs/DPIA_RECORDING.md` (pending legal review). Privacy policy draft 0.12.
- **Dependencies added:** none.

### D-036 Phase 16: data download, erasure, retention, policy changes

- **Date:** 2026-12-21
- **Status:** Accepted (owner: "Build it all", engineering calls delegated). Retention periods and policy wording pending legal review.
- **Decision:**
  1. Download my data (PRIV-03, ACC-09) is built on request, streamed as one zip: JSON per area, boards as `.excalidraw` files (opens in Connect or Excalidraw) and original uploaded files. It needs a sign-in from the last few minutes, allows one download per 10 minutes, and is audited. The zip writer uses Node's own zlib (no new dependency). Other people's messages to the person are included because they are part of the person's own conversations; grades appear only once returned.
  2. Deleting an account keeps the 30-day grace period from Phase 05, then the jobs tick erases the account. Classes the person owns pass to the longest-standing co-teacher with their boards, files and assignments; without one they are deleted with the account. Accounts of 12-year-olds whose parent never approved are erased after 30 days.
  3. Retention (PRIV-13) runs hourly from the jobs tick: expired sessions and codes at once, sign-in sessions after 90 days, email send logs after 2 days, audit events after 365 days, user reports after 730 days, call records after 365 days, and meetings with no activity for 12 months (class meetings stay with their class). The values sit in one place (`src/server/privacy/retention.ts`) and in the privacy policy.
  4. Policy changes (PRIV-02): a policy can name the version from which people must agree again (`reacceptFrom`) and list its changes. People whose recorded version is older are sent to `/policy-update` before using the app, with Agree, or download and delete. Minor wording changes do not ask again. Privacy policy draft 0.13 asks again (recording, captions, download, deletion periods).
  5. Staff passkeys (ADM-AC-02, promised for Phase 16 in D-023) are **deferred**. Admin is for the owner only (D-024), already uses an email code plus an authenticator app, and WebAuthn would add a dependency and a ceremony that cannot be tested end to end in CI without a virtual authenticator setup. Revisit before any staff are invited or with user passkeys (ACC-07).
  6. Security and privacy review in `docs/SECURITY_REVIEW.md`, with the owner tasks it found.
- **Dependencies added:** none.

### D-037 Website: expressive landing page, live product film and a playful 404

- **Date:** 2026-12-21
- **Status:** Superseded by D-041, except the 404 idea (point 5), which stays with a light look
- **Decision:**
  1. The public website gets its own expressive layer; the app keeps the calm rules in DESIGN_PRINCIPLES. Allowed on marketing pages only: large display type, an italic serif for accent words (Instrument Serif), chapters with their own solid colour (blue Meet, paper Whiteboard, green Classroom, ink promises), scroll reveals, and small interactive demos. Still no gradient blobs, glassmorphism or vanity numbers.
  2. The home hero is a "product film" drawn live from code, not a video file: a 22 second story (call, lobby admit, whiteboard, shared screen with mark-up) built from the real screens' design, with sample people. Every frame is a function of time, so it pauses, jumps to chapters, holds a still frame with reduced motion, weighs almost nothing and never goes stale when the UI changes. Pause control and chapter buttons meet WCAG 2.2.2.
  3. The same film exports to MP4 for social posts: `npm run film:record -w @connect/web` (16:10) or `-- --vertical` (1080 x 1920). It steps the clock frame by frame with Playwright and joins frames with ffmpeg (ffmpeg needed on the machine).
  4. Chapters have hands-on demos instead of screenshots: New meeting with a gallery/speaker switch, a real drawing pad (pressure aware, nothing leaves the device), and a Classroom preview card clearly marked as a preview with sample data (Classroom is Phase 11).
  5. 404 page (`app/not-found.tsx`): "We lost the connection". The Connect ring stands in for the 0, and the logo's dot hangs from it on a cable (a small Verlet rope). Drag the dot back into the gap to reconnect; "Reconnect for me" does it for keyboard and switch users; reduced motion settles the cable without animation. Answers HTTP 404.
  6. The handwriting in the film uses Excalidraw's font, already served from our own site for the whiteboard (no new request to another host).
- **Dependencies added:** `@fontsource/instrument-serif` 5.3.1 (OFL-1.1), self-hosted serif italic for display words.

### D-038 Phase 17: monitoring, alerts and operations inside Connect

- **Date:** 2026-12-21
- **Status:** Accepted (owner: "Build it all", engineering calls delegated).
- **Decision:**
  1. No external monitoring service yet (Grafana, Sentry, Datadog and similar need accounts and cost, and there is nothing hosted to watch). Instead: `/api/health/ready` for any uptime monitor, an Operations page in Admin fed by real checks, JSON line logs the host can collect, and alert rules inside the app. Adding an external uptime monitor and the host's dashboards is an owner task at launch.
  2. Job history (`job_run`, kept 14 days): every jobs tick records duration, counts and errors (no stack traces or data), so Admin can show that jobs run and what retention removed.
  3. Alerts (`ops_alert`, SEC-42): every 5 minutes, rules check failed Admin sign-ins (5 in 15 minutes), Admin sign-ins from a network that person has not used in 90 days, data downloads (20 in an hour), new accounts (200 in an hour), failed jobs (3 in an hour) and video call or whiteboard servers not answering. One open alert per rule key; new alerts are emailed once to owners and administrators; service alerts clear themselves. Thresholds are deliberately simple and will be tuned with real traffic.
  4. Live meetings come from the media server (who is really connected), shown as meeting code, kind, host, people and rooms, never titles. Staff can end a meeting in an emergency with a reason (ADM 3.6), using the host's own "end"; participants now see "The meeting was ended for everyone." for both cases.
  5. Operations code may count and sum content tables but not read them; a test enforces this, with three named exceptions (live meeting ids, emergency end, creation dates for the usage report).
  6. The daily sign-up summary (ADM 3.4) is now possible because the jobs tick exists. The usage report (ADM 3.18) is daily counts only, so no personal data leaves Admin through it.
  7. The public status page now checks video calls and whiteboards for real when the server has them, and shows them as not set up otherwise.
  8. Cost management (ADM 3.17) is not started: it needs billing exports from providers that are not chosen yet.
- **Dependencies added:** none.

### D-039 Phase 18: testing, performance and accessibility checks

- **Date:** 2026-12-21
- **Status:** Accepted (owner: "Build it all", engineering calls delegated).
- **Decision:**
  1. Every signed-in and Admin page is swept by axe in light and dark, on desktop and phone, with structural checks (one h1, skip link first, no sideways scroll). New pages must be added to `e2e/a11y.spec.ts`.
  2. Access control has its own suite (`e2e/authz.spec.ts`) that tries a stranger, a student and a signed-out visitor against pages and APIs. New routes that hold someone's data must be added to it.
  3. Page weight budgets per screen (`e2e/perf.spec.ts`) fail the build if a heavy library slips into a page. Lighthouse and real-network timings wait for staging (no Lighthouse dependency added now).
  4. HTTP load is measured with a small dependency-free script (`scripts/load-http.mjs`) instead of k6 or autocannon.
  5. Sign-in now returns people to the page they asked for (F2): the proxy passes the requested path in a header it always overwrites, and `safeNext` keeps it on this site.
  6. The public readiness check reuses results for 5 seconds.
  7. Report in `docs/QUALITY_REPORT.md`. External penetration test and manual assistive technology testing are owner tasks before launch.
- **Dependencies added:** none.

### D-040 Phase 19 prep: hosting plan and deploy setup (nothing deployed)

- **Date:** 2026-12-21
- **Status:** Proposed. The owner chose "Prepare a hosting plan first"; deployment waits for the owner's go-ahead.
- **Decision:**
  1. Recommended hosting: one Oracle Cloud Always Free Arm server running Docker Compose (web, whiteboard sync, worker, Postgres 17, Caddy for HTTPS, daily backups), LiveKit Cloud free plan for video, Gmail SMTP with an app password for email, sslip.io hostnames until a domain is bought. $0 a month. Comparison, limits and sources in `docs/HOSTING_PLAN.md`.
  2. Serverless hosting (Vercel plus Neon) was rejected for now: long-lived whiteboard WebSockets, the minute worker and files stored in Postgres need an always-on server and more than 1 GB of database.
  3. One container image (`Dockerfile`) serves the web app, sync server and worker. Install scripts run after the source is copied because Prisma's generate step needs the schema.
  4. `npm run preflight -w @connect/web` refuses unsafe production settings before start.
  5. Owner steps in `docs/GO_LIVE.md`. Claude creates no accounts and deploys nothing without the owner's go-ahead.
- **Dependencies added:** none (Caddy and Postgres are container images used only on the server). Two security overrides in the root `package.json`: `katex` 0.18.11 (GHSA-238p-pmpm-9mq7, pulled in by Excalidraw's Mermaid import) and `mysql2` 3.27.0 (GHSA-f763-mv98-7rv9, pulled in by Prisma and Better Auth, unused because Connect runs on Postgres). Both advisories were published after Phase 18; same-major patch versions, board tests pass.

### D-041 Website: a light, structured company site with product pictures

- **Date:** 2026-12-21
- **Status:** Accepted (owner: "I don't like the dark background ... it looks AI ... too much text ... get this thing looking like an actual company and a product that we can present as a Zoom competitor")
- **Decision:**
  1. The public website and the 404 are always light, whatever the system setting (`.site-light` in globals.css re-sets the light tokens). The app keeps following the system theme.
  2. One structure for every page, as on established product sites: a one-line notice ("in development, not open to the public yet"), a sticky header with four links plus Sign in and Start free, then sections of one message each (small label, short heading, one sentence, a picture), alternating white and light grey, and a plain footer. One type family (Inter), one accent colour, no serif accents, no colour chapters, no scroll reveals.
  3. The home hero is the product: a large picture of a meeting, with "Start a meeting" and a working "Enter a code or link" box (a public server action, no account needed, because guests can open any meeting link and wait in the lobby, D-025). Below it: Meetings, Whiteboard and Classroom rows, a grid of six meeting essentials, who it is for, privacy, and one closing call to action.
  4. Product pictures are drawn in HTML on a 1200 unit canvas that scales with its frame (`components/site/shots.tsx`): meeting, pre-join, whiteboard and class screens copied from the real app, with flat drawn sample people instead of photos. Each picture is one image to assistive technology with a full description.
  5. The live product film, its MP4 export script and the try-it demos from D-037 are removed: the owner found the page busy. Exported MP4s from D-037 stay in the project files.
  6. Copy is cut to the minimum and brought up to date (all three products are built; Connect is not public yet). The Features page lists what is built, with the same pictures.
- **Dependencies removed:** `@fontsource/instrument-serif`.

### D-042 Website: real people, motion and things to try

- **Date:** 2026-12-22. **Status:** accepted (owner request: "I need actual people... needs to be interactive, dynamic, moving, non AI. Look at Stripe, Netflix, Vercel").
- **Context:** the D-041 structure was liked, but the drawn people looked fake and the page did not move. We studied Stripe (live product cards, two-tone headings), Vercel (sticky scroll story with a product picture that changes) and Netflix (a drifting wall of real imagery behind one call to action).
- **Decision:**
  1. Real people on short muted video clips and photos from Pexels, under the Pexels License (free for commercial use, no attribution required, no showing people in a bad light, no implied endorsement). We credit every creator anyway in `docs/MEDIA_CREDITS.md`. Names on the tiles are made up and the page says it is a sample meeting.
  2. Media is served from our own site (`apps/web/public/media`, about 1.5 MB): 7 clips at 640 x 360, 7 seconds, no sound, plus 3 photos as WebP. No third-party requests, so the CSP and the "loads nothing from other servers" test stay as they are.
  3. Home: a live sample call at the top (who is talking changes, someone waits in the lobby and is let in, a wave; click a person to pin them), a sticky scroll story through Meetings, Whiteboard and Classroom, five demos that really work in the page (lobby, captions, reactions and raised hand, breakout rooms, noise suppression), audience cards with photos, and a slowly drifting wall of people behind the closing call to action.
  4. Motion rules: clips play only while on screen; one shared "Pause" switch stops every moving picture for the visit (WCAG 2.2.2); with reduced motion everything starts still on posters; content never depends on JavaScript to be visible.
  5. The drawn product pictures keep their layout, with the drawn faces replaced by the same real clips (Features page included).
- **Dependencies:** none added.

### D-043 Separate sign-up and sign-in screens

- **Date:** 2026-12-23. **Status:** accepted (owner: "I don't see a sign up screen, just sign in").
- **Context:** D-016 used one screen for both, and people looking for a way to create an account did not find one.
- **Decision:** `/sign-up` ("Create your account") and `/sign-in` ("Sign in to Connect") are separate screens that link to each other. The website's "Start free" and "Start a meeting" open sign-up. Underneath, the emailed code flow from D-016 is unchanged: either screen works for any email, and neither says whether an email already has an account. New people now also return to the page they came for after the welcome step.
- **Dependencies:** none added.

### D-044 Website: one lesson, all the way through

- **Date:** 2026-12-23. **Status:** accepted (owner: "invent something genuinely original ... anything that feels static, generic, or AI-generated is unacceptable", with full authority for the night and a request that big decisions be debated by several agents first).
- **Context:** a designer, a critic and a front-end architect reviewed the D-042 site separately. The designer and the critic asked for the same thing without seeing each other's work: stop listing features and let one thing the visitor makes travel through the product. A second round then attacked the proposal and checked every claim against the code. Notes in `AUTONOMOUS_LOG.md`.
- **Decision:**
  1. The home page is one playable lesson. The visitor shades a quarter of a hand-drawn circle in a sample call; the same drawing is then the saved board, the homework that is turned in, and the work a teacher comments on, and at the end they can save it as a picture. On wide screens this happens on one stage that never leaves the screen (`components/site/lesson`); on phones, and without JavaScript, each step has its own picture.
  2. Every visible control works. Nothing on the page looks like a button without being one.
  3. Three conversations around the same circle (Family, Team, Class) so the page is not only about schools. Family comes first.
  4. After the lesson: both sides of the lobby, played by the visitor; the terms in large plain words, including what is not finished; and the visitor's drawing. Removed: the sample gallery call, the scroll story, the demo grid, the audience cards, the wall of people and the small blue labels above headings.
  5. Blue means "you" on these pages: actions and whatever the visitor draws. Handwriting (Excalifont) appears only where a person wrote something.
  6. No camera on the website. Asking there could leave the camera blocked for the whole address, including the visitor's first real call.
  7. The Features page has four samples to try (captions, rooms, a drawing pad, marking homework) and lists only what is built. Its limits now say what the app enforces (20 MB per file, 500 MB per person) and which numbers are goals. The website no longer mentions emoji reactions or filtering barking, which Connect does not do.
  8. Link previews, `robots.txt`, `sitemap.xml`, a web manifest and a canonical address per page.
- **Replaces:** points 3 and 5 of D-042. Real people, self-hosted clips, one pause switch and the motion rules stay.

### D-045 The signed-in app: a place in the day, people with faces, light by default

- **Date:** 2026-12-23
- **Status:** Accepted (autonomous round requested by the owner; argued by several reviewers, see `AUTONOMOUS_LOG.md`). Changes the Home rules of `DESIGN_PRINCIPLES.md` and part of D-016, D-018 and D-031.
- **Decision:**
  - A sidebar with icons on computers and five tabs on phones (Home, Messages, Classes, Meetings, More). Boards are called Whiteboards everywhere.
  - Home shows the next thing, what needs the person, and today as a line with a gap for each meeting and a dot for "now". No greeting. New people get three plain ways in.
  - People and classes have a colour made from their id, used for avatars, class tiles and the calendar. There are no profile pictures to moderate.
  - Light for everyone. Dark, or the same as the device, is a choice in Settings, Appearance, kept in a cookie on that device.
  - One request every few seconds (`/api/me/pulse`) carries unread counts, new messages and incoming calls. It replaces the separate call polling.
  - Messages: list and conversation side by side, live. A message counts as read when the conversation is on screen in a visible tab.
  - Calendar: a week of hours on wide screens and a list of days on phones.
  - People can be invited to a meeting by name. The host never sees their address (`meeting_invite.byName`). Each calendar file names only the person it is for.
  - When a host ends a meeting, attendees with an account are kept in the state "ended" (no way back in). They can look back at the meeting and keep a copy of its whiteboard, following the owner's export setting. Students can hand in such a copy.
- **Privacy:** no new personal data is collected. The host is no longer told whether an invited address has an account, and starting a conversation by email gives one answer for every address that cannot be reached.
- **Consequence:** no new dependency. Migration `20261223090000_invite_by_name`.

### D-046 Security hardening: limits, live access and account states

- **Date:** 2026-12-23. **Status:** accepted (owner's overnight mandate: "Harden everything like production software at scale"). The debate behind it is in `AUTONOMOUS_LOG.md`.
- **Decision:**
  1. Limits live in Postgres (`rate_bucket`, `src/server/rate.ts`): one statement counts and decides, so parallel requests and restarts cannot get around them. This replaces the in-memory limiter and the email send log. Keys hold hashes, never an address.
  2. The visitor's address is read from the right of `X-Forwarded-For`, past our own proxies (`TRUSTED_PROXY_COUNT`, default 1).
  3. Better Auth is reached through a list of the endpoints Connect uses; everything else answers 404. Asking for a code again sends the same code while it lasts (stored encrypted instead of hashed for that reason).
  4. Meeting roles are derived on every request (`effectiveRole`) from the host and the class. The only stored role is a co-host the host picked.
  5. Taking access away also ends live connections (`src/server/calls/live.ts`, `src/server/account-state.ts`), and a check every minute compares real connections with the database: calls in the jobs tick, whiteboards by the sync server asking `/api/internal/board-access` (signed). LiveKit can also call `/api/livekit/webhook` to have it checked the moment someone connects.
  6. Lifting a pause returns a 12-year-old without a parent's approval to waiting. A deletion started by staff can be stopped only by staff.
  7. A whiteboard handed in as homework is read-only for everyone until the student takes the work back, leaves the class or the class is archived.
  8. A browser that has signed in as someone before carries a signed mark (`connect_known`, 180 days, essential cookie) that gives it its own allowance of codes. It signs nobody in.
  9. Board owners see the names of people who opened their link, no longer their email addresses.
- **Not done, and why:** hash-chained audit log, Admin recovery codes, rotating call rooms (see the log). Passkeys wait for a permanent domain, because they are bound to it.
- **Later the same day:** on upright phones only the call's board is pinned while the steps scroll. The visitor can keep the drawing as their first whiteboard: held in the tab (sessionStorage) for one hour after they choose it, confirmed after sign-in at `/boards/keep`, checked by a strict schema (`lib/kept-drawing.ts`) and rebuilt on the server as editable elements (`server/boards/kept-drawing.ts`).
- **Dependencies:** none added.

### D-048 Reliability: email outbox, isolated jobs, tested backups, visible errors

- **Date:** 2026-12-23. **Status:** accepted (owner's overnight mandate). Debate in `AUTONOMOUS_LOG.md`.
- **Decision:**
  1. All email except sign-in codes goes through a table (`email_job`, `src/server/email`): saved first, sent a moment later, retried after 1, 3, 10, 30 and then every 60 minutes until it is too late to be useful. Payloads are encrypted and erased when sent. No queue service: Postgres with `SKIP LOCKED` does it on one server.
  2. Sign-in codes are sent directly, because someone is waiting. With `EMAIL_DAILY_LIMIT` set (450 for Gmail), a fifth of any 24 hours is kept for them, counted from what was really sent.
  3. Every background job runs and is recorded on its own. A failed hourly, daily or reminder job gives its turn back and is tried again.
  4. Backups use the custom `pg_dump` format without a pipe (a failed dump used to look like a good one), keep the last 14 good copies, and once a week the newest is restored into an empty database. Results are written to `job_run`; late or broken backups raise a critical alert.
  5. Unexpected server errors are logged with the route file and a code, counted per hour in `error_count`, and shown to people as a page with "Try again" and that code. Never the address or the message, which can hold private text.
  6. The production setup limits memory and log size, drops Linux capabilities, gives the whiteboard server and worker only the settings they need, stops cleanly, and keeps `/api/internal` and `/api/jobs` off the internet.
- **Dependencies:** none added.

### D-047 App round 2: meetings that remember, work that saves itself, search

- **Date:** 2026-12-23. **Status:** accepted (owner's overnight mandate). Debate in `AUTONOMOUS_LOG.md`.
- **Decision:**
  1. Meetings keep a plan, notes and to-dos for each day they take place (`meeting_day`, `meeting_note`, `meeting_todo`, `src/server/meetings/notebook.ts`). People with an account read them if they are the host, were invited, belong to the class (from the day they joined) or were there (those days only). Guests see nothing. With chat turned off, only hosts write.
  2. Only hosts give to-dos to others, and only to people they could also message (same rule as COM-03, so an adult cannot reach a child they share no class with). The person can say no. To-dos show on Home.
  3. Notes are kept for 12 months, are in the data download, and are erased with their writer. Privacy policy draft 0.14 asks people to agree again.
  4. Student answers and grades save themselves. Teachers cannot see text, files or boards of work that was not turned in, on any page or address.
  5. Search covers a person's own meetings, classes, work, whiteboards and people they already know, their own conversations, and settings. Other people's email addresses are never searched or shown, and queries are not kept. A line that names a time becomes a planned meeting, with rules that run in the browser.
  6. AI summaries of meetings are not built: they cost money and would store speech.
- **Dependencies:** none added.

### D-049 App round 3: words are never lost, one press to call, classes that say when they meet

- **Date:** 2026-12-23. **Status:** accepted (owner's overnight mandate). Debate in `AUTONOMOUS_LOG.md`.
- **Decision:**
  1. Answers, grades with feedback, and meeting plans go through `Draft` (`src/lib/draft.ts`, `useDraft`). A save names the version it started from (`src/server/stamp.ts`), and the server refuses to write over a newer one. Unsaved words stay in the tab (`sessionStorage`) under the account's id and are cleared on signing out.
  2. The days a person was in a meeting are kept (`meeting_visit`, 12 months), because they decide which days' notes that person can read. They are in the data download. No times and no durations.
  3. Calling someone takes one press, and the caller is in the call while it rings. The person called can decline, answer with voice only, or answer. No button takes the keyboard. People under 18 have no call button on Home.
  4. A class meeting tells its students by a notification and on Home while it is on (`src/server/classes/live.ts`), never by email.
  5. Whiteboard lists show a picture drawn on request (`src/server/boards/picture.ts`): plain shapes, no scripts or addresses, boards up to 1.5 MB, one at a time. Nothing is stored.
  6. Lists never use Prisma's `_count` on relations, which counts the whole table. Use `groupBy` for the rows on the page.
- **Dependencies:** none added.

### D-050 Admin starts with what needs the owner

- **Date:** 2026-12-23. **Status:** accepted (owner's overnight mandate). Debate in `AUTONOMOUS_LOG.md`. Replaces the overview of D-023 and the feature flags page.
- **Decision:**
  1. The first page ("Today") lists what needs a person, most urgent first, with what to do. Below it: the last 24 hours of each service, with gaps where nothing was checked, and what happened since the last visit. Totals are on Usage.
  2. Reports are cases, one for each person reported. Staff decide where they read, with a reason, and can take a decision back. Reports survive the deletion of either account, for the 24 months in the Privacy Policy.
  3. "Pause features" (`brake`, `src/server/brakes.ts`) stops new accounts, or guests in meetings, for everyone. Existing accounts are not affected.
  4. A meeting ended by staff stays shut for 24 hours (`meeting.closedUntil`).
  5. A staff action that cannot be written to the audit log does not happen (`auditFirst`). Opening the people list, the reports or the live calls is logged once in 15 minutes.
  6. Staff see only the last part of a meeting code, because the whole code opens the meeting.
  7. The feature flags page is removed because nothing used it. `flags.ts` and its tables stay for the first feature that needs one.
- **Dependencies:** none added.

### D-051 App round 4: a bad moment never costs anyone their words

- **Date:** 2026-12-23. **Status:** accepted (owner's overnight mandate). Debate in `AUTONOMOUS_LOG.md`.
- **Decision:**
  1. Forms go through `ActionForm`, `OnceForm` or `steady` (`apps/web/src/lib/steady.ts`): a failed action becomes a message, nothing typed is cleared, and a second press within 700 ms is ignored.
  2. A teacher sees schoolwork only while it is turned in or returned (`mayTeacherSee`). Returning checks that the page showed the newest version of the work.
  3. Two people calling each other at once join one call. After a missed or declined call the caller can send a typed note as a direct message, for one hour. No handwriting, because it cannot be moderated.
  4. "Where you left off" shows a meeting's whiteboard to its host only.
  5. Access to copy a meeting's whiteboard ends six hours after the person was let in.
- **Dependencies:** none added.

### D-052 Limits that hold when everything arrives at once

- **Date:** 2026-12-23. **Status:** accepted (owner's overnight mandate). Findings in `AUTONOMOUS_LOG.md`, round 4.
- **Decision:**
  1. A person's file space (500 MB) is checked and used in one step, with a lock for each person. Four files at a time for each person. Uploads go only through `receiveUpload` (`src/server/classes/upload.ts`). Files that belong to nothing are removed after a day (`src/server/privacy/retention.ts`).
  2. "Download my data" is sent in pieces: one file in memory at a time. The limit of one in 10 minutes is counted before the work starts.
  3. The zero character, which Postgres refuses, is dropped from everything on its way to the database (`src/server/clean.ts`), in one place instead of in every form.
  4. New reports are emailed to Admin owners and administrators: ones to read first at most once an hour, others once a day. The email never says who or what.
- **Dependencies:** none added.

### D-054 A restore is one script, practised by a test

- **Date:** 2026-12-23
- **Status:** Accepted
- **Context:** Backups were made and tested, but bringing one back was a page of hand-typed commands. Practising it showed what those commands forgot: accounts erased since the backup came back, a half-loaded backup could have been put in use, and nothing said that `deploy/.env` is in no backup, although the owner's authenticator cannot be read without it.
- **Decision:** `deploy/restore.sh` (list, load, switch, undo, clean) loads next to the current database and swaps both names at once. Content goes back to the backup; decisions do not: erasures, pauses, parents' answers, sign-outs, blocks, reports, removals, staff, paused features, unsubscribes and the audit log are read from the database that is replaced. A table that cannot be read is named and handled on the safe side (no sessions, no open Admin invitations). `switch --as-is` leaves all of this out, for a restore that must reverse a decision. `e2e/restore.spec.ts` runs the real script on every change. Runbooks cover a lost server (10) and a lost authenticator (11). An authenticator that cannot be read is refused like a wrong code and logged as `authenticator_unreadable`.
- **Rejected:** Copying whole tables both ways (it would bring back the damage a restore is meant to repair), and point-in-time recovery with archived logs (more to run and to go wrong on one server; worth another look with a hosted database).
- **Consequence:** A new table that stores a decision about safety or access must be added to `WANTED` in the script. A restore keeps a second copy until `clean`, and needs room for it. Backups that leave the server should be encrypted (rclone `crypt`), which the owner sets up.

### D-055 App round 5: true calls, large text, and the lesson's whiteboard as a picture

- **Date:** 2026-12-23. **Status:** accepted (owner's overnight mandate). Debate in `AUTONOMOUS_LOG.md`.
- **Decision:**
  1. A teacher can give the class a picture of what was drawn in a class meeting: a PNG made in their browser from the picture they see, stored as an ordinary class file. Never a copy of the board, because a copy keeps what was erased. `Board.sharedAt` holds the change that was last shared or put away. Code in `src/server/classes/lesson.ts` and `src/components/classes/share-lesson.tsx`.
  2. Whether a meeting's whiteboard is open is kept in the room's data at the media server, written only by our server, so it survives people leaving and coming back.
  3. Hands from breakout rooms go through our server to the hosts. In the main room they still go from person to person.
  4. Sizes are in rem. Layouts for large text use the `tight:` variant (`globals.css`), which measures the width in the reader's own letters.
  5. Deleting something for other people asks first (`ConfirmDelete`). `KeepPlace` keeps the focus near where it was when its element disappears.
- **Dependencies:** none added.

### D-059 App round 6: call alerts, calls in Messages, plain settings

- **Date:** 2026-12-23. **Status:** accepted (owner's overnight mandate). Debate in `AUTONOMOUS_LOG.md`.
- **Decision:**
  1. Call alerts by Web Push for direct calls to adults, opt in on each device. Code in `src/server/push`, `public/sw.js`, `src/lib/call-alerts.ts`. Off until `PUSH_PUBLIC_KEY` and `PUSH_PRIVATE_KEY` are set (`npm run push:keys -w @connect/web`).
  2. The server posts only to the push services of Google, Mozilla, Apple and Microsoft (`endpoint.ts`). A device belongs to one sign-in and goes with it. At most 3 alerts in 10 minutes and 10 a day from one person to another. The caller is never told.
  3. The words never promise ringing or delivery. The missed-call email is now on unless turned off.
  4. The service worker only shows alerts. It has no fetch handler and keeps nothing.
  5. Calls are part of a conversation: `Conversation.lastCallAt`, read together with the messages.
  6. Text size is a cookie on the device, like light and dark.
- **Consequences:** the draft privacy policy (0.18 on the joined branch) names the push services, and everyone is asked to agree again. Counsel has to say whether they are sub-processors. Under-18s stay out until the DPIA covers it.
- **Dependencies:** none added.

### D-064 App round 7: the call on every screen, work given out when it is ready, marks on the page

- **Date:** 2026-12-23. **Status:** accepted (owner's overnight mandate). Debate in `AUTONOMOUS_LOG.md`.
- **Decision:**
  1. An assignment exists before the class sees it: `Assignment.publishedAt` is null until "Assign". Every list, search, reminder and notice for students asks for it.
  2. Teachers write on handed-in files and whiteboards in a layer of its own (`WorkMark`, `src/lib/marks.ts`, `src/server/assignments/marks.ts`). `draft` is the teachers' and is never selected for a student or an export. "Return" copies it to `returned` in the same step as the grade. Marks on a whiteboard belong to the version they were made on.
  3. PDFs are drawn in the browser by the pdf.js that is already here, in a worker of its own, with limits on pages, pixels and time.
  4. A whiteboard is shared with one person by name (`BoardMember.direct`), with a message in the conversation.
  5. While only the hosts draw in a meeting, one person can be given the pen (`MeetingAttendee.drawAllowed`). It ends with the session, and with any change of "Everyone can draw".
- **Rejected:** changing the student's file, red ink, a grade counted from ticks, seeing marks before they are returned.
- **Consequences:** migrations `20261223220000_assign_later_and_marks` and `20261223221000_draw_allowed`, both only add. The version before gives an assignment out at once, as it always did.
- **Dependencies:** none added.

### D-056 What a host decides counts for one session of a meeting

- **Date:** 2026-12-23
- **Status:** Accepted
- **Context:** A meeting row is used again for every occurrence of a weekly meeting and every lesson of a class. Locks, removals, denials and admissions stayed on it for ever, unless the host pressed "End meeting for everyone".
- **Decision:** A session lasts from the first person coming in until nobody has been in the call for 15 minutes (`meeting.seenLiveAt`), or until the host ends it. Then the lock, admissions and denials are forgotten. Someone removed waits for the host next time, whatever the settings, and sees nothing of the meeting until let in (`meeting_attendee.askFirst`). Within a session, people already let in pass a lock, and people in the call at that moment also pass a new passcode or guest setting when they change rooms. Someone denied can ask again after five minutes. If the media server does not answer, nothing is forgotten.
- **Rejected:** One row for each occurrence (a large change to links, boards and notes for the same result), and a permanent ban from a meeting (removing someone from the class or guest list does that).
- **Consequence:** Built on the app track's call code (`apps/web/src/server/calls/session.ts`), tested in `e2e/sessions.spec.ts`. Migration `20261223170000_meeting_session`.

### D-057 A camera and sound check on the website, on its own page

- **Date:** 2026-12-23. **Status:** accepted (owner's overnight mandate). Debate in `AUTONOMOUS_LOG.md`, website round 15.
- **Context:** "Nobody can see or hear me" is the commonest trouble on a first call, and the page before a call can only help once somebody is waiting. D-044 kept cameras off the website because a refusal also blocks the first real call.
- **Decision:** `/check` asks for the camera and microphone, only after a press and only there. The person records four seconds and plays them back. Devices are off before playback, and whenever the page is hidden or left. The recording stays in the page's memory. Nothing is sent or stored. No other page of the website asks for a camera.
- **Replaces:** point 6 of D-044.
- **Dependencies:** none added.

### D-058 Admin answers its owner's questions and says what each button did

- **Date:** 2026-12-23
- **Status:** Accepted
- **Context:** Someone who had never seen Admin did ten real jobs in it. Taking back a decision about reports left the person paused under the words "Closed without action", actions finished in silence, and the audit log could not say what was done on one day.
- **Decision:**
  - Undoing a decision can also end the pause, and a paused account is never described as "no action". It is refused when a later decision kept the person paused. Letting someone back in can be undone the same way.
  - The result of an action stays on screen after the thing it was about has gone. What was typed stays when the server refuses.
  - The audit log opens on what staff did, by day, without the pages they only looked at. Its download is complete and streamed.
  - An account page shows the last five emails to that person: kind, time and result. Only sign-in codes and account notices are named, because other kinds would say what someone does. The Privacy Policy says so (0.17).
  - People get an email when staff pause their account, end the pause, mark it for deletion or stop that. It never gives the reason, mentions a report or names anyone.
  - Usage compares 30 days with the 30 before, in numbers and never in percent.
- **Rejected:** One-time backup codes for Admin: one more secret to lose, and the link made on the server already works without email and without the old phone (`docs/RUNBOOKS.md` section 11). Weekly active people: Connect does not record who comes back, and starting to would need a reason and a policy change. Counts of one person's classes, files or messages on their account page, and data files made by staff: both go beyond what the Privacy Policy says staff see.

### D-060: Updates that people do not notice

**Date:** 2026-12-23. **Status:** accepted (security and reliability track, after a review by a skeptic and a rehearsal on a local copy of the server).

**Problem.** Every build gave all server actions new names, so a form that was open during an update failed and lost its text. In a call, "OK" on a tip could load the page again, which ended the call and threw away a recording that exists only in that page. A whiteboard that reconnected before the app was back dropped what had been drawn meanwhile. Going back to an earlier version meant building it again while Connect was down.

**Decision.**

1. `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` is a required production setting, the same for every build. Actions then keep their names for as long as their file and function name stay the same. Actions must accept forms of the version before: new fields are optional.
2. `scripts/keep-static.mjs` keeps the script files of the last four versions, because open pages load parts such as the whiteboard only when they are needed.
3. Nothing in a call uses a server action. Leaving the page while recording asks first.
4. No answer from the app is never treated as a refusal. The whiteboard, the lobby and a change of room ask again. A host's action that fails says so. A page that refreshes by itself waits while someone is filling something in.
5. `deploy/update.sh` makes a backup, builds beside the running version, changes the database, switches, opens a page, and goes back by itself when that fails. The whiteboard server restarts only when its code changed.
6. Database changes happen completely or not at all (`BEGIN;` and `COMMIT;` in the file: Prisma does not do this by itself), and only add. Removing or renaming takes two updates: first a version that no longer uses it, then one that removes it. `src/lib/migrations.test.ts` checks both. An exception needs the comment `-- breaks the version before: <reason>`, and then `update.sh back` is not possible past it.

**Rejected.** A banner that asks people to load the new version (nobody needs to act). Two copies of the app side by side (twice the memory for a gain of about one second). `deploymentId` (one server never runs two versions at once, and the build id already tells them apart).

**Measured** on the local copy, one page every 0.2 seconds: no failed request, longest wait 1.5 seconds.

### D-061: Browsers report what breaks in them, and nothing else

**Problem.** Connect counted only its own server's errors. A page that breaks in one browser, a call that stays silent or a whiteboard that never connects looks fine to the server. In a small beta people do not write in: they leave.

**Decision.**

1. The browser reports to our own server (`/api/problems`), not to an outside service. No new dependency, no other company involved.
2. A report holds the kind of page (`/classes/[id]`), the type of error, the line in our own code and the browser's name and main version. Never the message, the address, the account or a cookie. Five failures that throw no error are reported by name: a call that did not connect, a call that was cut off, someone's sound or picture that did not arrive, a whiteboard without a connection for 30 seconds, a camera background that did not start.
3. The server trusts none of it. Each part is looked up in a fixed list (`src/lib/problem.ts`) and becomes "Other" or "[id]" when it is not there. A test compares the list with the pages that exist. The place in our code is kept only when our server has that file; Admin shows the code around it, because the scripts are made small and a line number alone leads nowhere.
4. One network counts at most 5 times an hour for one problem and 20 times in all, and one hour holds at most 50 different problems. The alert needs 6 reports of the same problem in one clock hour, in any browser, so one network alone cannot raise it. At most 3 such alerts are open at a time. The price: a fault that only one school has shows in the list, but raises no alert.
5. Not reported, because nothing of ours is broken: a lost connection, an update while the page was open, an error that starts in a browser extension, a page changed by a translator before it was read (React repairs that).
6. Admin shows these reports in a list of their own, says that they are not verified, and keeps them out of the service history.

**Rejected.** Sentry and similar (another company receives data about children, and session details are hard to keep out). Keeping the message or the full trace (they hold names and typed words). Counting people affected (needs an identity). Reports about slow pages (no question of the owner that they would answer yet).

### D-062 A press before the page is ready counts

- **Date:** 2026-12-23
- **Status:** Accepted (autonomous website work)
- **Context:** On a weak phone with a weak connection the words of a page are there after 3 seconds and its scripts after 6 to 10. A button pressed in between did nothing. "Create account" was worse: the browser sent the form itself, the page loaded again and the email address was gone.
- **Decision:** A small script at the top of every page (`apps/web/src/components/early`) remembers the last press and what was typed until React listens, shows the button as busy, and carries it out once. Links and forms that work without scripts are left to the browser.
  - Only the last press counts, only for 20 seconds, and only if the button is still there. Pressing twice out of impatience does it once.
  - It runs with the page's nonce, so the content security policy is unchanged. Nothing is stored or sent.
- **Rejected:** Buttons that look switched off until the page is ready: honest, but it makes everyone wait and hides the page's purpose. Making every form work without scripts: right for joining with a code, which already does, but sign-up needs steps on one page.
- **Consequence:** A new form that is sent by hand needs nothing extra. Give a button that is not for sending `type="button"`, as before.

### D-063: Blocking, reporting and removing people have to hold

**Problem.** Two reviewers tried to get past each of these and did so 13 times. A student removed from a class came back with the same code a second later. A blocked adult still reached a child through a class invitation with words in the class name, a changed meeting, a whiteboard link, or the room of an old call. Somebody in a call who was being shouted at had no way to report it. What a sender deleted was missing from the report.

**Decision.**

1. **Removed stays removed.** A class remembers who was removed (`class_removal`). The code and the link only let them ask; a teacher sees "Was removed from this class on ..." beside the request. Invitations from before the removal, and those a removed co-teacher sent, no longer work. Leaving on your own is not a removal.
2. **A block closes every private way between two people:** messages, calls (also one that is running and rooms of earlier ones), class invitations, meetings by name, and whiteboards by link or by name. Classes and group meetings stay: a block must not shut a student out of a lesson, and must not be a tool to shut someone else out. Unblocking brings shared whiteboards back by itself.
3. **Nobody is told.** One sentence for every refusal: "You can't message or call this person on Connect." It is the same for a block, for someone under 18 and for an account that is gone. An invitation to someone who blocked you counts as sent.
4. **Everyone you meet can be reported:** from the call (guests too, about guests too), and at `/report`, which lists only people you share a class, meeting, conversation or whiteboard with. Someone else can be named in words.
5. **A report holds** the last 30 messages of the reported person if the reporter agrees, where they met, and for guests the name they used. A deleted message shows as "(deleted by the sender, time)", without its words. Reports by guests count as urgent, because their age is unknown.
6. **Signing out a device means it:** the call and the whiteboard on it end too.
7. **Under 12:** the answer to "too young" is no longer another birthday. A cookie without a name or date stops new accounts in that browser for a day. A parent's address that leads to the child's own mailbox (`name+mum@`, dots in Gmail) is refused.

**Changed after a second attack (14 findings).**

8. A block also shuts the blocker's own meetings: the other person can knock, and nobody hears it. Meetings, to-dos, search hits and notes of someone blocked leave the blocker's lists. In lists they keep the name they had when they were blocked, because a new name is a way to write.
9. School goes on through a block. If one of the two teaches a class they share, homework, returned work and lessons are still announced, without the other's words.
10. Who left a class or was removed can still block or report the people they were with, for 90 days. In meetings the list holds people who were there on the same day, not everyone who ever used the link.
11. A co-teacher who goes leaves the class a copy of their whiteboards. As owner of the originals they could otherwise go on drawing in front of the class.
12. Staff see when the reporter chose the title of the place themselves.

**Rejected.** Telling people that they are blocked (retaliation). A block that takes both out of shared classes (a pupil could remove another from a lesson). Staff reading the conversation themselves (no undisclosed surveillance: only what a reporter sends). Automatic suspension after some number of reports (a class could do that to one child).

**Known limits.** Nobody is told about a block, but someone in the same class can work it out: the other is in the list of people and cannot be messaged. The only way around that would be to pretend that messages arrive. A guest leaves no trace once the session is over, so afterwards they can only be described in words. A second account with another address is a new person. A teacher who approves by hand sees a name, not an identity. Whether deleted messages may be kept for reports is D-OPEN-18.

## D-065: One date of a repeating meeting, and honest emails about changes

**Date:** 2026-12-23. **Status:** accepted (app round 8).

1. A single date is named by the day the repeat puts it on, in the meeting's time zone (`meeting_change`). It holds a new time, or none when the date is left out. All reading of dates goes through `src/server/meetings/series.ts`; nothing else may work out dates of a repeating meeting.
2. A new time for every date starts from the next one. Dates of the last 120 days that were held are kept as they were. Single changes to later dates go.
3. An email about a change goes out only when the name or the time is different. People taken off the list are told that they are no longer invited, not that the meeting is cancelled.
4. News about a time stores the time (`notification.aboutAt`), and is written out on the reader's clock.
5. The host, and nobody else, sees who was asked and is not in the call. One reminder in ten minutes for a meeting, and 20 a day for a host.
6. A host and someone they asked by name or address, who then came, count as people who know each other. A shared link does not make anyone known.
7. Search shows a line from a plan, a note or a to-do only when the notebook itself would show that day to the person.

**Rejected.** A copy of the meeting for the changed date (two links for one meeting, and notes apart). Free times of other people.

### D-066: A parent's permission can be seen and taken back

**Status:** accepted, 2026-12-23 (round 12, decided without the owner present; the log is in `AUTONOMOUS_LOG.md`)

**Context.** A 12-year-old needs a parent's yes (D-012). That yes was one press on a link, and then nothing: no way to see what it led to, none to take it back, and "No" deleted the account even when the address was a typing mistake.

**Decision.**

1. `/parent` controls the permission and does not watch. It shows the child's name and address, whether the account is on, and the names of classes and teachers. Not messages, calls, meetings, grades, contacts, blocks or reports. The page says so, and the child reads the same list in Settings, with the day the parent last looked.
2. No account for parents. A link goes to the address that said yes, works once within 30 minutes, and opens the page for 30 minutes. The answer to "email me a link" is the same for every address.
3. Taking permission back closes the account at once (devices, calls and boards too) and erases it after 7 days. The parent can undo it until then. "This is not my child" closes it and asks for the right parent.
4. "No" asks one more thing: my child, or not my child. An account that was in use before is never erased at one press by an address that may be wrong.
5. Staff can close the page for a parent a child is afraid of, or put a parent aside and ask for another. The second also stops a deletion. Both need a reason and are in the audit log.
6. Every decision about one account (parent, staff, clean-up) waits for the others behind a lock on it (`src/server/lock-user.ts`) and looks again.
7. Emails to parents have a fixed subject. A name typed by a child cannot hold a link or a phone number there.
8. It ends when the child turns 13. Somebody who turns 13 while waiting is let in.

**Rejected.** A list of the people a child writes to, or of their activity (a child who asks for help must not be seen doing it). A download of the child's data for the parent on the page (it holds the same things; a person answers such requests). A parent password. Asking for an identity card or a bank card (a decision for the owner and a lawyer, D-OPEN-21).

**Known limits.** An email address does not prove who somebody is: a child with a second mailbox can say yes to themselves. That is why D-OPEN-21 is open. Strangers can still get up to 10 such emails a day in one mailbox.

### D-067: One answer to an invitation, and forms that are kept

**Status:** accepted, 2026-12-23 (round 9 of the app, decided without the owner present; the debate is in `AUTONOMOUS_LOG.md`)

**Decision.**

1. The only answer to an invitation is "I can't come", for one date or for all. No yes, no maybe, no reason. Only the host sees it. It works signed in and from the email, without an account.
2. The address in the email is signed for one invitation and does nothing when it is opened. It ends with the invitation or the meeting.
3. An answer is about a start time. When that moves, the answer is gone and the email about the new time asks to say it again.
4. A block is never revealed: what the host knew before stays as it is, nothing new is shown.
5. Forms that make something new are kept in the browser tab, by account, until they are sent or the person signs out. Never a passcode, never a file.
6. During a call, Back closes what is open and then asks. After a call it works as everywhere else.

**Where.** `src/server/meetings/absence.ts`, page `(auth)/invitation/[id]`, table `meeting_absence` (migration `20261223250000_cant_come`), `src/lib/keep-form.tsx`, `src/components/call/back-button.tsx`, `src/lib/spell.ts`. Tests in `e2e/first-hour.spec.ts` and `e2e/meetings.spec.ts`.

**Known limits.** Taking an answer back after a block removes what the host saw of it. A kept form does not hold files, links or whiteboards of an assignment.

### D-068: Nothing people made disappears without a word

**Status:** accepted, 2026-12-23 (round 14, decided without the owner present; the log is in `AUTONOMOUS_LOG.md`)

**Context.** An engineer who had not seen the code before looked for ways to lose what people made. Seven were proved. The worst: when a co-teacher deleted their account, every assignment they had set went too, with the students' work and grades.

**Decision.**

1. What a teacher makes for a class belongs to the class. When an account is erased, its assignments, materials and their files pass to the class's owner, also in classes the teacher left before. Of a whiteboard the class keeps a copy as it is now; older versions are the teacher's own and go. Announcements, comments and messages are the person's own words and go too, but an announcement that others answered stays as an empty one, with the answers. Before that, the page about deleting an account lists the classes and shared meeting notes that go with it, and members of a class that ends are told the day.
2. A whiteboard that says "saved" stays in the sync server's memory until the database has it. A failed save is tried again every 5 seconds, also when everyone has left and while the server is stopping. Admin says how many are waiting.
3. Automatic whiteboard versions get thinner with age: at most 30 and 100 MB for a board, close together for today and further apart before, back to the oldest. The newest always stays.
4. Every returned grade is written down with who gave it (`returned_grade`), and teachers can read earlier ones, or delete the words of one that was meant for someone else. A page that did not show another teacher's newer grade cannot return over it: the teacher sees both and picks.
5. The backup program measures the disk every half hour. Admin warns below 20% free and again below 10%. Old backups go before the disk fills, never the newest three, and no copy is started that would not fit.
6. `/api/health/ready` answers 503 on the production server when jobs have stopped. With a full disk the database still answers, but no alert can be sent from inside, so the outside monitor has to call.
7. Video minutes are added up for everyone together, one number a day, and Admin warns at 60% and 85% of the free plan. Never per person or per meeting.
8. For failed calls, one network is enough for an alert: a school is one network. It says so, and it is not emailed, because it may also be one person who tried five times.
9. A whiteboard above 50 MB says that the last changes are not saved, instead of "saved".

**Rejected.** Keeping a deleted teacher's name on their assignments (they asked to be erased). Showing students their earlier grades (the teacher corrected them on purpose; they are in the student's data download). A limit on whiteboards per person (nothing shows that it is needed). A test write to the database at every readiness check.

**Known limits.** When the owner of a class without a second teacher deletes their account, the class goes, as the page before it says. A meeting goes with its host, and the notes that others wrote in it; the page says that too. Files that pass to a class owner count towards their space. If the sync server is killed while the database refuses to save, the drawing is lost unless someone still has it open.

### D-069: A door to the next meeting on every page, and two page widths

**Status:** accepted, 2026-12-23 (round 10 of the app, decided without the owner present; the debate is in `AUTONOMOUS_LOG.md`)

**Decision.**

1. From ten minutes before a meeting until 15 minutes after it began, every page of the app except Home has one line and one button: "Meeting at 3:00 PM", Join (or Start for the host). For students also while their class is meeting. In the sidebar on a computer, in the top bar on a phone.
2. It never shows a title, a name or a class, because others may be looking at the screen. The request behind it (`/api/me/next`) does not contain them either.
3. No countdown, no red, no motion, and nothing at any other time.
4. Pages have two widths: full for lists, 42rem for reading and forms.
5. People have 16 looks (eight colour pairs, each also reversed).
6. Removing a person or a material asks first.
7. In a call, a button has either a name that changes or "pressed", never both.

**Where.** `src/lib/soon.ts` (when and what, tested), `src/server/home/soon.ts`, `src/components/app/soon.tsx`, `src/components/classes/member-menu.tsx`. Tests in `e2e/soon.spec.ts`.

**Known limits.** A meeting that was made or moved in the last minutes can appear up to five minutes late. The page of an open whiteboard has no sidebar, so nothing appears there.

## D-070: One person gets a share, not everything

Date: 2026-12-23. Status: accepted (technical).

**Context.** On free plans everybody shares one mailbox (450 emails a day), one video plan (5,000 minutes a month) and one disk. An attacker with an ordinary account used them up for all: a replayed "Return" emailed a student each time, invitations alone allowed 400 a day where 360 exist, and saved whiteboard versions had a limit in number (50) but not in size. A walk through the go-live guide found the other half: a server that says "online" while nobody can reach it.

**Decision.**

1. All email that one person causes comes out of allowances of 40% of a day's ordinary email (144 of 360), in `src/server/email/allowance.ts`. There are three apart: meetings (invitations and changes), cancelling, and the email that goes with notifications (reminders are charged to the host, due work to its author). New invitations over it are refused, with the number that still fits. A change or a cancelled meeting always goes through, and the host reads how many people got no email. A notification always arrives in the app.
2. Between ordinary email (80% of the day) and sign-in codes there is a second reserve of 10% for parent approvals, account notices and alerts.
3. The same news is told once: returning a grade with nothing new in it, or handing in again and again, does not add news.
4. 20 invitations a day from one person to one address. 40 new guests an hour from one network in one meeting.
5. Saved versions of a whiteboard: 100 MB for the owner's and 100 MB for everyone else's, the newest always stays. 1 GB for all whiteboards of one owner. Automatic versions do not count in that. The copy made before a restore is never refused: over the total, the oldest such copies go. The page says how many older versions made room.
6. `tellIfClassEnds` is the only way a class hears that it ends. It looks at how things are and makes the news match: it also covers the last co-teacher leaving, staff pausing or deleting a teacher, and takes the news back when someone can take over.
7. `deploy/update.sh` ends by opening both addresses with their certificates. Certificates are only given out when the server can be reached from outside, so this is the check that "online" was missing.

8. A parent can take permission back at any time, and give it again 5 times a day: those emails go before everyone else's.

**Changed after review.** At first there was one allowance for everything. A day of a teacher with 28 students used it up: invitations, an assignment, a reminder and 28 returned papers, and then moving a lesson was refused. That is why there are three, and why a change is never refused.

**Not done.** Several accounts together can still use up a day; making accounts can be paused in Admin. A cap on the video minutes of one host. A real teacher with three lessons a day would hit any number that also stops an attacker, so this stays an alert (D-068), the pause for guests and ending a live call in Admin.

## D-071: Worksheets people write on, and nothing lost to a bad connection

**Status:** accepted, 2026-12-23 (round 11 of the app, decided without the owner present; the debate is in `AUTONOMOUS_LOG.md`)

**Decision.**

1. "Write on your copy": a student gets one copy of a whiteboard that came with an assignment. It is part of their work, teachers see it once it is turned in, and pressing again leads to the same copy. It follows the owner's export setting and has a limit of 10 MB. A copy that nobody wrote on yet is taken anew when the original changed.
2. "Step by step": a whiteboard that a teacher gave a class can be written again in the browser, one line for each press, in the hand of whoever wrote it. The pace is ours, because times are not stored. Pages, locked things and filled shapes are there from the start, so what covers an answer goes on covering it. Nobody is told that it was used.
3. Pages and pictures that are brought in are locked in place. "Move or remove pages" in the board's own menu loosens them.
4. One undo is one stroke. Emptying the whole board is for the owner, in a call for the hosts.
5. Hosts and others who may draw in a call can bring in one of their own whiteboards, as a copy.
6. A form that got no answer is sent again under the same mark (`once`), so messages, posts, comments and meetings are not made twice. Other words make another id.
7. What was drawn goes on being sent after the board's page was left, for an hour, while Connect is open in that tab.
8. A dropped call is entered again by itself: at most 5 minutes later, 3 times in 3 minutes, with microphone and camera as they were. Not for calls between two people, and not after the same person joined elsewhere.
9. Offline, a link in the app does nothing and says why.

**Where.** `src/lib/steps.ts`, `src/components/board/steps-view.tsx`, `bring-board.tsx`, `pages.ts`, `src/lib/fresh-ids.ts`, `src/server/once.ts`, `copyWorksheet` in `src/server/boards/service.ts`, `src/components/app/offline-links.tsx`. Tests in `e2e/worksheet.spec.ts` and `e2e/lost-answer.spec.ts`.

**Known limits.** Order is the order of the board, so a line that was corrected later comes later. Steps are guessed from where the writing stands. A whiteboard with several pages still opens on the first page and has no page arrows, and marks on such a board are made on one picture of it.

## D-072: A private test by invitation

Date: 2026-12-23. Status: accepted (technical); the owner chooses in Admin when to use it.

**Context.** The roadmap has an invite-only beta in Phase 19. Until now anyone who found the address could make an account, or, with the pause, nobody. Every new tester would have opened the door for everyone.

**Decision.** Admin, "Who can join": anyone, or only invited people. Invited are addresses on a list there (with an email if the owner wants), and addresses that a member invited by email to a class, or to a meeting (until a week after it, because guests are offered an account when they leave). Class codes and links do not count, because they are passed on and never end. People who have an account are never asked, and guests join meetings as before. The pause for new accounts wins over it.

- It is asked in `src/server/admission.ts`, called where an account is made (`auth.ts`), after the emailed code was right. So it covers Google too, and nobody can find out whether someone else was invited.
- The list holds an address until its account is finished, or 60 days. Not until the code is accepted: a slip in the birth year would use the invitation up. Gmail addresses match with or without dots.
- After a restore, people who joined since the backup go back on the list, or nobody of them could come back. Staff actions are in the audit log without addresses.
- It starts switched off. `docs/GO_LIVE.md` switches it on before the address is given to anyone.

**What it is not.** A wall. One member can let a second address of their own in by inviting it. It keeps a small test small; the pause is for abuse.

**Turned down.** Letting a class code admit people (a teacher would like it, and it would be on the internet within a week). Starting switched on (somebody who installs Connect would meet a closed door before they have an Admin account, and every test would start by opening it).

## D-073: Whiteboards with several pages, and looking before restoring

**Status:** accepted, 2026-12-23 (round 12 of the app, decided without the owner present)

**Decision.**

1. A whiteboard with several imported pages opens on the first one, as wide as the screen, and says "Page 2 of 4" with a button to the page before and after. Pages are what was imported (`customData.page`) or what is locked. The order is down, then the next pile to the right.
2. An earlier version is shown as a picture before anything changes. "Restore this version" is there, not in the list. The question that the browser asked before is gone, because the picture answers it.
3. Nothing is restored before the whiteboard as it is now is saved. Before this, a restore went ahead when saving had failed.
4. A picture that people read (marking, sharing a lesson, an earlier version) keeps the shape of a tall whiteboard instead of putting it as a strip into four by three. Small pictures in lists stay four by three.
5. Somebody who may only watch and scrolled away gets "See what is being drawn" as soon as something is drawn outside their screen. Not for people who draw themselves: two people often draw in two places.

**Where.** `src/components/board/page-arrows.tsx`, `view.ts`, `version-view.tsx`, `src/server/boards/picture.ts`, `?picture` at `/api/boards/[id]/versions/[versionId]`. Tests in `e2e/worksheet.spec.ts`, `e2e/board.spec.ts` and `e2e/authz.spec.ts`.

**Known limit.** Marks are kept as places on the picture. Marks that were made on a tall whiteboard before this change stand in another place now. Nothing is online yet, so this touches test data only.

## D-074: GitHub runs the full checks once, when work is ready to merge

**Status:** accepted, 2026-12-23 (owner request)

**Why.** The 2,000 free minutes of December were used up on December 23. By the start and end times of every job, about 2,100 minutes were used, 1,600 of them on that one day. Half went to runs that were cancelled because another push came. A full run costs 62 to 69 minutes in four parts, and about 350 minutes went to checking `main` after pushes and merges.

**Decision.**

1. A push starts nothing. The full checks start when the label `ready to merge` is put on a pull request, or by hand. GitHub checks the pull request as it will be after merging, so `main` is not checked again.
2. The quick checks are one job, and the browser tests wait for it. A mistake in formatting costs about 4 minutes, not an hour.
3. Two parts of browser tests, not four. Each part installs and builds again, about 4 minutes. The run takes longer, and nobody waits for it.
4. Pull requests that only change documents skip the browser tests. The downloaded browser is kept between runs.
5. Everything is tested where it is made: `npm run check:full`.

**Cost.** Estimated at 50 to 60 minutes for a full run, so about 35 finished pieces of work a month.

**Turned down.** Paid minutes (D-011). A public repository, where minutes are free (D-013). The owner's computer as a runner: it must be on, and it would run whatever a pull request contains. Starting when a draft is marked as ready: a pull request that was never a draft would get no checks.

**Known limit.** Two pull requests that each pass can still break each other. When a second one is merged soon after the first, bring `main` into it before the label. GitHub cannot stop a merge without checks here, because branch protection for private repositories needs a paid plan.

## D-076: Admin looks and works like a console

**Date.** 2026-12-23. **Status.** Built, waits for the owner's yes. Replaces the look of D-050, not its rules.

**Why.** The owner saw Today ("3 things need you.") and said that it looks entirely AI. It did: a sentence as a headline, coloured bars beside each item, advice in large type, a narrow column in the middle and empty space around it.

**What.**

1. Admin fills the screen: a fixed menu with icons on the left, the search on top, content up to 100 rem wide. Below 1024 px the menu is a bar at the bottom.
2. Today is a list of work (what, area, since, action), then new accounts and meetings for each of 30 days, the newest accounts, calls now, and each service with its last 24 hours. No tiles with totals.
3. Every list is the same table, every state the same icon with a word (`Status`), every view switch the same tabs. Titles are names, never sentences.
4. Nothing new is shown about anybody. The newest accounts on Today are the first rows of People, so opening Today is written to the audit log as looking at people, at most once in 15 minutes.

**Where.** `src/components/admin` (`ui.tsx`, `shell.tsx`, `icons.tsx`, `day-bars.tsx`, `day-lines.tsx`), `perDay` in `src/server/ops/watch.ts`. No new dependency, no migration.

## D-077: Short pages

**Why.** The owner said that Connect writes too much on its pages: "not a blog post but a company product, limit to just short things and remove unnecessary clutter".

**What.** On the website, the sign-in screens, the app and Admin, a page has a title, its controls and at most one short sentence of help. Text that repeats what a control says is gone, and so are page intros in Admin. These stay, because the law, safety or an irreversible step needs them: draft notices on policies, "not open yet", "not ready for schools", not end-to-end encrypted, no virus scan yet, everything for parents, warnings before deleting, emergency advice and error messages.

## D-079: A plainer website: tabs, picture cards, tinted panels

**Why.** The owner disliked the "small print, in large print" rows and pointed to zoom.com, Google Meet's page, stripe.com and paypal.com. Those four share a few patterns: one short claim with one or two buttons in the middle, a product shown in tabs, cards that are mostly picture, a photo beside a few words, a row of facts with icons, and a short last call to action. Only these patterns were taken, no words, images or brand. Their structure was read as text, because this environment cannot open the sites in a browser.

**What.**

1. Home: headline, "Start a meeting" beside the join box, then the sample call with tabs (Call, Whiteboard, Homework, Feedback) in place of the long scroll story of D-044. Below: three picture cards, one photo, four facts, and the board to draw on.
2. Lists between ruled lines became flat tinted panels on About, Security, Accessibility and Features. No gradients, nothing dark.
3. The "both sides of the lobby" sample is gone.

**Trade-off.** Without JavaScript, Home shows the call only, not all four parts.

## D-080: Virus scan of uploads with ClamAV

**Date.** 2026-12-24. **Status.** Built. The owner asked for it. It must cost nothing.

**What.**

1. Every upload (class files, lesson pictures, assignment files, schoolwork, files in messages) goes past ClamAV in `receiveUpload`, before it is stored. A file with a virus is refused, and the audit log keeps the name of the virus, never the file's name.
2. No answer is not a yes: while the scanner does not answer, files cannot be added. A file with too many layers to look at everything is refused too. Password-protected files are let through, because nobody can look inside them.
3. Files stored without a scan are checked by a job. One with a virus stays in the list but cannot be opened, and is left out of downloads of one's data.
4. Admin, Operations shows the scanner and the date of its list. It is an alert when it does not answer or when the list is 7 days old.
5. The scanner runs beside the app, on a network without the database, as an ordinary user. Nothing leaves the server. Without `CLAMAV_URL` (development) files are marked as not checked, and Classwork says so; preflight refuses to go live without it.

**Why ClamAV.** Free and open source, and runs on the Windows laptop (Docker) and on the free Arm server. Its `clamav-debian` image is the one with an Arm version; 1.4 has long-term support. Measured: about 1 GB of memory, 1 second for a 20 MB text file, 7 seconds of waiting while a new list loads. One list in memory at a time, because two would need twice as much.

**Turned down.** VirusTotal and other online scanners: people's schoolwork would leave the server. A scanner as a JavaScript package: they only start ClamAV too, and talking to it takes 100 lines.

**Known limits.** ClamAV finds known viruses, not every new one. Files found clean are not scanned again later. Pictures placed on whiteboards are not scanned.

**New.** Docker image `clamav/clamav-debian:1.4`. No npm dependency, no migration. The new browser test takes about 12 seconds.

## D-081: The website, second design pass

**Date.** 2026-12-24. **Status.** Built. The owner asked for the level of zoom.com, Google Meet, stripe.com and paypal.com. This time they were looked at in a browser, not read as text. Patterns were taken, never their pictures, words or brand.

**What we saw, and what it became.**

1. Stripe: a mosaic of cards of different widths, each with pieces of the real product in layers, cut off by the edge. Home now has four: Meetings, Whiteboard, Classes, Calendar and messages.
2. Stripe: headings in two tones, the claim dark and the rest quieter. This replaced the row of icons and small intro lines.
3. Google Meet and Zoom: a person on video with a piece of the app in front of them. Zoom also sets its app window on a full picture: our sample call stands on a band of blue as wide as the window.
4. PayPal: flat, sure colour and one photo from edge to edge. Our three tints are stronger (still flat, still light), and "Easy at any age" is one large photo.
5. All four have a typeface of their own. Headings on the website are now **Schibsted Grotesk**. Text and the app stay Inter.

**Also.** Features shows each product on its own colour, and limits as figures instead of ruled rows. About has a large photo.

**Turned down.** Gradients and dark sections (all four use some; the owner does not want them), customer logos and numbers (we have none), menus that open over the page (five links do not need them).

**New dependency.** `@fontsource-variable/schibsted-grotesk` 5.3.1 (SIL Open Font License, free, served by us), loaded by the website only.

## D-083: Meetings, classes and messages: what others sell as premium

**Date.** 2026-12-24. **Status.** Built. The owner asked for everything that comparable products charge for, free for everyone and without running costs.

**What.**

1. Meetings repeat every two weeks, monthly (by date or by weekday) or on chosen days, and can end on a date. The rule stays one line of text in `recurrence` (`src/lib/repeat.ts`), so older meetings need no change.
2. Calls: polls (also with right answers, also without names), questions with votes, a shared timer, reactions, one person large for everyone or for oneself, hold space to talk, someone picked at random, a small window, captions in the reader's language. Data goes through `/api/meetings/[code]/activities`; the call is only told to look again.
3. Classes: quizzes that mark themselves, grading tables, saved comments, topics, copies for another class, work and posts for later, attendance by day.
4. Messages: answers to one message, one reaction per person, voice messages up to 3 minutes, messages that wait for a time.
5. Booking pages: an adult gives hours and one link; whoever may contact them picks a free time and gets a normal meeting.

**Choices.**

- Right answers of a quiz never reach the browser before the work is handed in. The server marks.
- Attendance shows days only. How long somebody stayed is not stored (D-049) and is not started now.
- Things for later sit where readers cannot meet them: messages in a table of their own, posts and work behind `sendAt` and `publishedAt`. When a message goes out, `contactDecision` is asked again, so a block in between counts.
- A booking link shows the same "not found" for closed, unknown, blocked and out of reach (D-063). People under 18 have no booking page, and can book only with adults from their classes. One lock for each host, so one time is never given twice. At most three coming bookings per person and host.
- Translation runs in the browser. Where the browser cannot, the choice is not shown.

**Turned down.** AI summaries and AI notes (cost, and words would leave Connect), group conversations (needs a safety debate for people under 18 first), telling the host who looks away, noise and length of stay, cloud recording (needs storage that costs money), rooms with paid phone numbers.

**Known limits.** Work, posts and messages for later need the worker (`npm run worker -w @connect/web`). Voice messages, the small window and translation were tried only in Chromium with a test microphone.

**New.** Migrations `20261224120000_call_activities`, `20261224130000_class_tools`, `20261224140000_messages_more`, `20261224150000_booking_page`. No npm dependency. Four new browser test files, about 2 minutes of a full run.

## D-090: Feedback from inside Connect

**Date.** 2026-12-24. **Status.** Built. The owner asked for it before the first real calls.

**What.** "Send feedback" is in the menu, in a call, on a whiteboard, after a call and on the error page. People choose a problem or an idea and write a few words. The page (without anything after the ?), the browser and the version go with it, and the dialog says so. Guests can send it too. Admin, Feedback lists it, and an answer goes out by email. The owner gets at most one email an hour about new feedback.

**Limits.** 10 an hour for one sender, 200 a day for all guests together. Kept 24 months. Part of one's data download, and erased with the account.

**Turned down.** A screenshot sent along: it could show other people, a chat or a child. An outside feedback service: data would leave the server.

**New.** Table `feedback`, staff right `handle_feedback`. No dependency.

## D-091: Sign in with Google, ready for keys

**Date.** 2026-12-24. **Status.** Built, hidden until the owner adds keys. Tried with a stand-in for Google, not yet with Google itself.

**What.**

1. The button shows only when both keys are set and the address stays the same. Google sends people back only to addresses that were registered with it, so on a `*.trycloudflare.com` link the button would always fail.
2. Connect asks for name and email address only. Google's access keys and the Google picture are never stored.
3. Google always asks which account, because people share computers.
4. An address that Google has not confirmed opens nothing: no existing account, and no new one either. Before this, a new account in someone else's name was possible.
5. Every refusal is shown on the sign-in page in plain words.

**Free way to a fixed address for the laptop.** Tailscale Funnel gives a fixed `*.ts.net` address on every plan, the free one included. Not set up; it would also keep invitation links working after a restart.

**New.** No table, no dependency.

## D-092: Profile photos, for adults only

**Date.** 2026-12-24. **Status.** Built. The debate is in `AUTONOMOUS_LOG.md`.

**What.**

1. People of 18 and over can add a photo in Settings, Profile. Under 18 there are initials, checked when a photo is sent and again whenever one is shown.
2. A photo is given only to signed-in people who share a class, a conversation, a call, a meeting or a whiteboard with its owner. Guests see initials.
3. The server makes a new picture of 256 by 256 pixels from the pixels it was sent, after the virus scan. Place, time and anything hidden in the file are gone. The original is not kept.
4. Who blocks someone stops seeing their photo. The blocked person still sees the blocker's, because a photo that goes away would reveal the block (D-063).
5. Staff can see a photo on the account's page, where each look is logged, and take it away. The person gets an email and cannot add another one until staff allow it. A restored backup does not bring it back.

**Trade-off.** Someone who once received a photo's random address can open it for as long as the photo exists, if signed in. They have already seen it, and it changes with every new photo.

**New.** Table `profile_photo`, column `user.photoOff`. `sharp` 0.35.6 (Apache-2.0) as a direct dependency: it was already installed through Next.js, and it reads and makes pictures without running anything in them.

## D-087: A whiteboard with everything others sell as premium

2026-12-24. The owner asked to "go all in on whiteboard sophistication" with what other products sell as premium.

**What others charge for** (their price pages, 2026-12-24): Miro sells private mode, voting, timer, sharp exports and recordings from $8 a month; Mural unlimited boards and private rooms from $9.99; Zoom Whiteboard unlimited boards, templates and version history for $7; Explain Everything unlimited slides and video length for $69 a year. In Connect all of it is free (D-011) and costs the owner nothing: it runs in the browsers of the people on the board.

**Built.** Two buttons on every whiteboard, also in a call. "Add": sticky notes, formulas, graphs, 16 templates, mind maps from a list, tables, stamps, slides, covers that hide an answer, paper (squared, lined, dots, music) and shapes that tidy themselves. "Together", only for whoever leads (the owner, or a host in a call): present slide by slide, everyone follows me, timer, voting on notes, and a round where everybody writes first and all is shown at once. In the menu: download as a PDF with a page for each slide, and record a video of the board with your own voice, which stays on the device.

**How.**

- What everybody shares now (timer, vote, round of ideas, who leads) is in the shared document, in a map called `live`; the paper is in `look`. No migration. A copy of a board starts without `live`.
- What one person does (their votes, their unfinished ideas, where they look) is never stored: it is sent beside the document, as pointers are. So people who may only look can vote and give ideas, and still cannot change the board. Votes are shown only as totals. Ideas leave a person's browser when the leader shows them, not before; without names, they are also shuffled.
- A formula or graph is a picture that remembers what it was made from, so that it can be changed again. Pictures of boards made on the server accept only such plain shapes as SVG, and nothing that can load or run something.
- Undo needs things that were taken off to stay in the list as deleted. Taking them out of the list made "Undo" also remove the step before.

**New dependency.** `mathjax-full` 3.2.2 (Apache 2.0), loaded only when somebody opens Formula. It draws formulas as shapes, without fonts from elsewhere and without `eval`, which our security policy forbids. KaTeX needs its own fonts and page styles, so its formulas cannot be placed on a board as a picture. MathLive is a second large library for typing. Its own simple notation is refused by our policy, so `src/lib/board/formula.ts` reads "1/2 + x^2 = sqrt(9)".

**Turned down for now.** Comments pinned to a board (names would stay on other people's boards after an account is erased), PowerPoint files, ruler and protractor, anything with AI.

**Known limits.** The clock of a timer is the server's, asked for when the board opens. Votes of someone who leaves before the result are not counted. A video is made in real time and kept in memory until it is saved, so a very long lesson may be too much for a small phone. Not tried on a real phone, tablet or in Safari.

## D-093: A film with sound on the home page

2026-12-25. The owner asked for a promotional film with music and a voice, with the whiteboard in the lead and people seen as in a real call, because visitors do not know what Connect can do until they see it.

**Built.** One minute (63 seconds), under the sample call on Home, with a link to it in the first screen. Every screen in it was filmed in the running app, with six accounts in one real call; only the camera pictures were replaced by clips from Pexels, because the app has no users yet. Text, cuts and sounds sit on the beat of the music (120 a minute).

- It never starts by itself, since it has sound. Before the button is pressed only a still picture is loaded (61 KB). Then 9.5 MB at 1080p, or 5.3 MB at 720p on small screens.
- Captions for the voice, and the film in words for people who cannot see it.
- "Other apps charge for this" rests on the price pages listed in D-087. Check them again before launch.
- Sources and licences: `docs/MEDIA_CREDITS.md`.

**Unlike D-037.** That film was the page. This one is one part of a page that works without it.

**Found while filming, and fixed.** A whiteboard could stop with "This page did not load" when several people drew and somebody undid a step at the same moment: the undo could leave an entry in the shared document with nothing in it. `packages/whiteboard-sync` now skips such entries. In a model of three people drawing at random, such an entry appeared in 17 of 63,574 runs: rare, but it stopped the board for everyone on it.

**When a scene changes.** If the look of the whiteboard or the call changes much, the film has to be made again, or taken off.

## D-094: The film plays by itself

2026-12-25. The owner asked to take off the button and the words around the film, and to let it play by itself on scroll, as the product pages of large companies do. Replaces how D-093 shows it; the film itself is the same.

- From edge to edge, opening up while it scrolls in (CSS only, and only without reduced motion). It plays while a third of it is on screen and stops when it is not, so it costs no data to somebody who never scrolls there.
- Silent at first: browsers do not allow sound before a press. A small sound button starts the film from the beginning with sound. Without sound it opens on a face in the call, the same moment as the still picture, so nothing jumps.
- A small pause button, because WCAG 2.2.2 asks for one for anything that moves by itself for more than 5 seconds. It is the same switch as for the other moving pictures.
- With reduced motion or Save-Data it stays a picture until somebody presses play. The film in words is still there for screen readers.

## D-097: One look for the website, sign-in and the app

2026-12-25. The owner asked for a new look and for words like a company's, not a blog's. Website and app had grown apart: the app was small and grey with its own headings, the website had pastel panels with drawn pieces of the product.

**The idea: the product is the picture.** The website shows recordings of the running app. The app got the website's headings, its buttons and one frame.

- **Website.** Home: headline, the film (on a computer it begins smaller, so the first screen shows a whole face, and grows from edge to edge while the page scrolls), a tour of the four products, whiteboard tools, the sample call to try, one photo, four facts. A page for each product (`/products/meetings`, `whiteboard`, `classroom`, `messages`, content in `src/content/products.ts`) and a menu for them. Features is now the full list with the limits. The pastel mosaic (D-081) and the drawn person are gone.
- **App.** Menu and bar on one tinted frame with the page as a sheet on it. Headings in Schibsted Grotesk. Pill buttons. Classes are cards in their own colour, and the same colour heads the class. No coloured bars at the side of rows.
- **Calls.** Darker room, rounder tiles, larger round controls. Nothing decorative was added.
- **Words.** A heading names the thing: "Security", not "What we can see, and what we cannot." At most one line of help. American spelling.

**Turned down.** A dark website (refused before, D-041). Pictures made by AI, and drawn people. A second accent colour: blue stays the only colour for something to press.

**When a screen changes.** The recordings in `public/media/app` are of the app on this date. If the look of a call or the whiteboard changes, film them again (`docs/MEDIA_CREDITS.md` says how).

## D-095: The first lesson without preparation

2026-12-25. The owner asked for an easier first visit (a ready-made math or physics board and a one-tap practice call) and for a whiteboard without another product's name or look on it. The person in mind teaches math and physics online, is 68, and sends students a link.

**Ready-made lessons.** Twelve, with three or four slides each and three questions with covered answers at the end: straight lines, quadratic equations, right triangles, sine and cosine, adding fractions, percentages, speed and acceleration, forces, energy, projectiles, electric circuits, waves. They are plain text in `src/lib/board/lessons.ts` and become ordinary things on a board, so everything can be changed. They start from Whiteboards or Home, or are added to any board with "Add", "Lessons". A teacher should still check them: they were written here, not taken from a course book.

**Diagrams.** 24 small drawings for circuits, forces and geometry (`src/lib/board/diagrams.ts`), each added in one piece. The little pictures in the panel are drawn from the same parts, so they cannot differ from what is added.

**Practice questions.** Twelve topics, easier or harder, with new numbers every time and the answers covered (`src/lib/board/exercises.ts`). The numbers are chosen so that no calculator is needed. No AI: every answer is worked out by the code, and the tests solve every kind of question a second way, from its words alone.

**Homework from the same questions.** In a self-grading quiz, "Math and physics questions" adds them with their right answers. Where a question has two answers it asks for the larger one, and fractions are accepted in every way of writing the lowest terms. The unit is in the question, because an answer in another unit would otherwise count as right.

**Which page the teacher is on.** On a board with pages, whoever leads tells their page number with their pointer. Everyone else reads "Rosa is on page 3" and can go there. It does not move anyone's screen: that is what "Everyone follows me" is for.

**Graphs that move.** A letter in a graph, as in "ax^2 + b", gets a slider. On a computer the panel stays open after adding, and the graph on the board follows whenever the slider rests, so a class sees what "a" does. Not at every step of the slider: each position is a picture that is kept with the board.

**Calculator, ruler, protractor.** The calculator writes the sum on the board as a formula with its answer. The ruler and the protractor are pictures one can see through, and are moved and turned like any other thing. The ruler was turned down in D-087; the first teacher here teaches geometry and physics, so it is worth the one picture it costs.

**The whiteboard after the call.** Everyone who leaves a call can download its whiteboard as a PDF, without an account. It is made on their own device from what they were just looking at, so nothing is stored for it and nobody gets to see more than they saw.

**Copy invitation.** The time, the link and what to do, as one message to paste anywhere (`src/lib/invitation.ts`).

**Practice call.** A real call: the real lobby, the real call screen and a real media room. The practice student is a second participant that runs in the teacher's own browser. It knocks, sends a picture and sound through the media server, says back what the teacher said, and raises a hand. One line above the controls says what to try next, and is ticked off by doing it.

- Not a drawing of a call, as on the website's `/practice` for guests: the question before a first lesson is whether _this_ microphone and _this_ connection work, and only a real call answers it.
- The student is called "Practice student" everywhere. The film is the one of "Sam" on the website (`docs/MEDIA_CREDITS.md`).
- What the teacher says is recorded for four seconds in the browser, played into the room once, and gone. Nothing is stored.
- A meeting of the kind `practice` is closed to everybody but its host, whatever they do with the link. It is in no list, search or count, ends for good when the host leaves, and is deleted after a day. No migration: `kind` is text.

**The whiteboard's own look.** "Mermaid to Excalidraw" is now "Flowchart from text": one step on each line, answers under their question, no arrows to learn. Copied Mermaid flowcharts are read too. The library's help, its list of fonts, its menu of extra tools and its question before clearing are replaced or gone. Shapes are drawn with straight lines and typed words in clear letters by default; before, both imitated handwriting. Boards drawn earlier stay as they are.

**Turned down.** A tour with arrows pointing at buttons (people close it), lessons made by AI (nobody could vouch for them), a practice call without an account (it would use the media server for anyone who asks).

**Found on the way.** Calls ended at once under `npm run dev`, because React mounts everything twice while developing. On a phone, a slide opened with its title behind the buttons.

## D-096: Lesson replay

2026-12-25. The owner asked for it: after class, a student scrolls back through the whiteboard and hears what was said at each moment.

**Built.** A host or co-host chooses More, Lesson replay. Afterwards the lesson is under Lessons in the class, or on the page of the meeting. The board and the voices follow one clock. Pressing something drawn goes to when it was drawn. Also: speed, skip pauses, the whole board with later parts faint, what was said as text with search (when captions were on), a list of the pages and everything written on the board (worked out in the browser, `lib/replay/moments.ts`), and private marks, also during the lesson.

**Not a video.** The board is kept as its changes, about 2 MB an hour or less, and each voice at 24 kbit/s, about 11 MB an hour. A video would be hundreds. It counts in the file space of whoever keeps it (1 lesson at a time, 3 hours at most, 40 MB must be free).

**Who is kept.** The whiteboard, and the voice of the person who keeps the lesson. Everyone else is asked, and only people of 18 and over with an account can say yes. The media server tells the recording browser who said yes, so nobody can say it for someone else. Each voice is a file of its own, so it can be taken out again, at any time, by its owner. In a breakout room nothing is kept.

**Pause.** Whoever keeps the lesson can pause it for a private moment. The sound stops at once in their browser, the whiteboard and the words on the server, and everyone sees "paused". The lesson's own clock stands still (`lessonTime`), so the replay goes straight on. When it is not known whether a pause worked, the sound stays off.

**Who may open it.** The class as it is now, or whoever was in the call while it was kept and was not removed (`replay_person`). Not whoever was there that day: a tutor can use one link for a different student every hour. Decided only in `server/policy/replay.ts`; every byte goes through `openedLesson`. The teachers, the host and whoever kept it can rename, unshare and delete it. It goes with the account of whoever kept it, because it is their voice.

**How.** `apps/collab/src/replay.ts` writes the board's changes, `components/call/lesson-keeper.ts` the sound, `server/replay/build.ts` puts them together, `components/lesson` plays them. No new dependency, no new service: the WebM files are written by `lib/replay/webm.ts`. Sound goes through the virus scan. Migrations `20261225100000_lesson_replay`, `20261225120000_lesson_pause` and `20261225130000_lesson_people` only add.

**When things go wrong.** The teacher's page may be loaded again: the same lesson goes on. Up to the last 5 seconds of sound before that are lost. If their computer is gone, the server ends the lesson after three minutes and saves what it has. A sound file that a browser cannot play is left out, and the whiteboard plays on.

**Found on the way, and fixed.** The call was left as soon as the browser asked "Leave this page?", also for someone who chose to stay (this was so for ordinary recordings too).

**Turned down.** Video of faces and shared screens (storage, and children), asking children or their parents for their voice, summaries by AI, public links.

**Known limits.** Can be started only in a browser that records WebM with Opus. Played with sound files made in Chrome; not tried on a real phone, in Safari or with two real microphones. A child near an adult's microphone can be heard.

## D-098: A call stays true through a bad connection

2026-12-25. Calls were tested with the connection cut, with a network that blocks calls, with ten people, and in Firefox.

**After a break.** What our server and the others said meanwhile never arrived, so someone who came back saw an old call: a board that was closed, a chat that was off, a hand nobody saw. The page now asks how things stand (`POST /api/meetings/[code]/room`, changes nothing) and says again what the others should know. Someone cut off in a breakout room that has closed goes to the main room.

**Coming back by itself.** Up to five tries in three minutes, each after a longer wait, also in a call between two people. The other person waits 90 seconds for someone who lost the connection and 12 seconds for someone who closed the page. The media server says which of the two it was.

**Said as it is.** "Connecting" until the call has begun, instead of "You are the only one here". A network that blocks calls is named, with what to try. A microphone that stopped is not blamed on the host. Someone who talks while muted is told, three times in a call at most.

**Sound only.** Under More, and offered when the connection is weak. The videos of others are not sent to this device. Its own camera stays as it was.

**Messages from strangers to the call.** A message of someone whose arrival is not known yet is kept until it is. Before, one in eight hands raised right after joining was lost, and such a message passed for one of Connect's own.

**Sign-in.** A code works once. When the answer to it is lost, the page first looks whether it is signed in, and only then tries again.

**An answer that got lost.** Pressing Answer again within a minute works, also when the first press did reach the server. Answering someone who just hung up says so.

**Write on a tablet.** More, Write on a tablet, shows a code to scan. The host's whiteboard opens on the tablet as an ordinary whiteboard page, and the call stays on the computer. Opening the meeting's link on a second device offers "Only the whiteboard" too. Only the owner of the board can do this: nobody else can open a meeting's board outside the call, and that stays. No new rights and no new link: the address is useless to anyone else.

**Invitations to a class.** The emailed link names the class and who invited, before anyone presses. Once used, it opens the class for whoever is in it (`?class=` in the link). It used to say that the invitation had expired.

**Backgrounds.** A background can be chosen before joining, with the preview showing it. A blurred or changed background is on the camera before the first picture is sent (`cameraWith` in `effects.ts`: every place that turns the camera on passes it). Before, others saw the real room for a moment, and saw it for good after a lost connection, a reload or a breakout room unless the background was kept for every call. When a background leaves the page less than half of its time for ten seconds, the video goes off together with it and the person is told. Not the background alone: someone who hid their room should not suddenly show it.

**A whole school behind one address.** Forty new guests an hour may come from one network. Once the host admits people, the count begins again, so a lecture of 45 comes in. Someone who floods the lobby is not admitted and gets no further.

**A class of forty.** The list of people is you, the hosts, then everyone by name, with a search from eleven people on. "Lower all" appears with three raised hands. Measured with 41 people in one call: the host's page never had a task longer than 50 milliseconds. 29 people drawing on one whiteboard at the same time for 20 seconds: every one of 319 strokes arrived, and the longest pause on the host's page was 53 milliseconds. The whiteboard keeps its own layers (`isolate`), because its buttons once covered "Admit all".

**Nothing lies over a button.** 25 states of a call were checked on six screen sizes. "Wants to join" (`asking-line.tsx`) is now a line above the controls, like a raised hand: before, it covered "Stop sharing", "Stop recording" and "Close whiteboard" until someone answered. On a phone there is room for one such line, and the person at the door comes first. Captions stay above the whiteboard's own buttons. What still may cover others: a menu, a full-screen panel and the notice that recording has begun.

**A press that does not get through.** The page stays, one line says so, and what was typed is still there. Before, 33 forms and single buttons replaced the page (the whole whiteboard, in one case) or stayed locked. Forms of one button use `SteadyForm` (`src/components/ui/steady-form.tsx`), forms with their own sentence use `steady` and `byHand` (`src/lib/steady.ts`). Never `<form action={...}>` alone in the app. A page that does fail keeps the menu (`(app)/error.tsx`). Test: `e2e/no-answer.spec.ts`.

**A clock that is wrong.** The app and calls count with the server's time (`src/lib/right-time.ts`), learned from its answers. A computer three hours ahead used to show the next lesson as ended.

**Turned down.** Keeping what was said in the chat during a break (the chat is not stored, on purpose), and trying to come back forever (a battery, and a call the person has given up on).

**Not tried.** A real iPhone: ringing, voice messages, the one question for camera and microphone, a phone call that comes in during a call.

## D-099: Video meetings first, with the whiteboard

2026-12-25, owner: "This is a video conferencing tool first, to replace zoom and with its whiteboard."

- Order everywhere (website, footer, app menu): meetings, whiteboard, messages and calendar, classes last. On a phone: Home, Meetings, Whiteboards, Messages, and the rest under More.
- Headline: "Video meetings with a shared whiteboard". Lessons, practice questions and lesson replay stand at the end of the whiteboard page and on the classroom page, never first. The sample call on Home opens with a team.
- In the app: ready-made lessons are folded away under your own whiteboards, and come last under "Add".
- No bare lists of a word and a line (Home's four facts, About's five). What matters is in the hero line, or in a sentence.
- "Say who does what" is gone from the Meetings page: nobody saw at a glance what it was. To-dos from a sentence stay in the app.
- Handwriting on the website falls back to a plain font, not to the phone's own cursive.
- No class feature was removed.

## D-100: A history of every call in Admin, and what stands out in it

2026-12-26, owner: "there's no way to see how much calls have been made and history and length and stuff when it ends... I need insane analytics", clean, professional, not AI-looking.

**What is written down.** `call_record` (one row for each call: when, how long, how it ended, how many people, kind, host), `call_stay` (one row for each time someone was in it: from, to, computer or phone, browser, breaks) and `call_pulse` (one row a minute: how many people, cameras, microphones, screens, whether the whiteboard was open). Written by `apps/web/src/server/calls/history.ts` from three sides: the browser says that it came or left (`POST /api/meetings/[code]/connection`), the video server is asked who is there, and the worker looks once a minute. A gap of 15 minutes makes a new call. Practice calls do not count.

**What is never written down.** What was said, written, shown or drawn. No sound, no picture, no chat.

**Pages** (`/admin/calls`, for roles that may see analytics): Overview (numbers against the time before, what stands out, days, patterns), History (every call, filters, CSV), one call minute by minute, One day (all calls drawn through the day), Compare (any number for each of anything, split by anything), Who comes back. Every bar and every finding leads to the calls behind it, because all pages read the same address (`call-filter.ts`).

**What stands out** (`call-findings.ts`) is rules with thresholds, not a guess by a model: the day the free video minutes run out, a browser that does worse than the others, days unlike the same day in other weeks, regular meetings that stopped, waiting for the host, a few hosts carrying most of the time, and more. A rule stays silent while there are too few calls.

**Names.** Only the host has one, for staff who may open accounts. Everyone else is "Person 1" or "Guest 1", also for the owner. CSV files hold no names. Opening a page is in the audit log.

**Turned down.** A map of who talks with whom and lists of the busiest people: that is watching people, many of them from 12 years on, not running a service (D-058 stands: no usage for each person). D-058 also turned down counting who comes back, for want of a reason and a policy change: the owner's request is the reason, the policy says so now, and only counts of people are shown. One score for the health of everything: nobody can say what 73 means. Rebuilding calls from before today: only days and counts were kept, so lengths would be invented. The pages say since when there is a history.

**Changed in the privacy policy** (0.23, draft): times in calls, device kind, browser and breaks are named, kept 12 months, the minutes 90 days. Everyone is asked to accept it again. A person's download holds their own times in calls. Erasing an account takes the name off its calls.

**Measured** with 69,000 calls and 289,000 stays in a year: the overview opens in 3.5 seconds for the whole year, every other page in under 2. With 700 calls all are around one second. More than 100,000 calls in one period are not read, and the page says so.

## D-101: Everyone hears who was there before them, and the camera on the back

2026-12-26, owner, after real calls: one person could not hear the other after leaving and coming back, and the back camera did not work.

**Sound.** A call plays a voice when the video server announces it. While someone comes in the page shows "Connecting", and the part that plays sound was not there yet when the voices of the people already in the call were announced. So whoever came in last could miss them, and coming in again only moved the problem to the other person. `AudioRenderer` (`in-call.tsx`) now also takes up the voices that are already there. `e2e/rejoin.spec.ts` checks that sound really plays, not only that it arrives, and failed before.

**Back camera.** One button, on your own picture and before joining, on phones and tablets. `camera.ts` asks for the other side, then for the other camera by name, tries again for phones that open one camera at a time, and brings the first one back when nothing works. Before, a failed try left a frozen picture, and with a background on it could not turn back. The chosen camera is kept in breakout rooms and after a lost connection. Not tried on a real phone.

**Length of a call.** There is no limit in Connect: a call goes on until everyone leaves or the host ends it, as the website says. The free video plan allows 5,000 minutes a month, counted for each person.

## D-102: A nicer address, with Vercel as the front door

2026-12-29, owner: "Is there a way to fix the name and make it better instead of these numbers", then "what about vercel?" and yes to the offer.

**What.** `https://meetonconnect.vercel.app` (`meetconnect`, `joinconnect`, `meet-connect` and `connectmeet` were taken). A Vercel project named `meetconnect` with one file, `deploy/front/vercel.json`, hands every request on to the laptop. Connect itself still runs on the laptop: when that is off, so is the link.

**How the app knows.** `APP_URL` is the new address, `OTHER_APP_URL` the server's own one, and `FRONT_SECRET` is added to each request by Vercel (`apps/web/src/lib/front.ts`). Only with the secret does the app believe what Vercel says about the visitor's address, so limits count people and not Vercel's machines, and nobody can make an address up.

**Both addresses work.** Links that are sent out always use the new one. Being signed in counts for one address only, so moving on inside the app never changes it (`originInUse`). "Continue with Google" shows only at the new one, because Google sends people back there.

**Not through Vercel.** Live drawing goes straight to the sync server at the old name, and video and sound straight to LiveKit. The worker calls the app directly.

**Nothing is kept at Vercel.** Its cache is turned off for this project. But it can see what passes through, so the privacy policy (0.24, draft) names it, with LiveKit and Google, and everyone is asked again.

**Limits.** The free plan is for non-commercial use and pauses at 100 GB a month, for all projects of the account together. A domain of our own (about $10 a year) needs none of this and stays the better end state.

## D-103: Visits to the public pages, counted by Vercel

2026-12-29, owner: "setup analytics properly for free on Vercel".

**What.** Vercel Web Analytics on the project `meetconnect`, free plan: 50,000 visits a month across all projects of the account, one month to look back. Above that, counting pauses; it can never cost anything. Replaces "no analytics" in D-020.

**Only public pages.** An address in the app can hold a meeting code, an invitation or a board. So there is a list of what counts (`apps/web/src/lib/visits.ts`: the pages of the website's own menus, `/sign-in`, `/sign-up`), everything else is never sent, and whatever follows the page in the address is dropped. Vercel's script would follow people into the app by itself; that is switched off and we say which pages count.

**No package.** `@vercel/analytics` only adds the same script. Ours is about 50 lines in `apps/web/src/components/visits`. The script comes through our own address, so the CSP is unchanged.

**Only at the main address.** Vercel serves the script only there, so at the laptop's own address nothing is loaded or counted. The site keeps working when the script is blocked.

**Privacy.** No cookies and nothing stored on the device. Browsers that ask not to be tracked are not counted. Privacy policy 0.25 and cookie policy 0.4 (drafts) say so. Nobody is asked to accept again: it concerns the public website, and the app itself is not counted. A lawyer should look at this, because people from 12 use Connect and city-level location is part of it.

**Not done.** Custom events (a paid feature) and Speed Insights.

## Open decisions (owner input needed)

| ID        | Question                                                                                  | Recommendation                                                                                                                                                                                                                                                                                                                                 |
| --------- | ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D-OPEN-03 | Fair-use limits (participants, storage, recording retention)                              | Use the proposed values in `FEATURE_MATRIX.md`, then adjust to fit free tiers and load tests                                                                                                                                                                                                                                                   |
| D-OPEN-07 | Source code licence (proprietary or open source)                                          | Given the owner's non-commercial goals, consider AGPL-3.0 open source later; private for now                                                                                                                                                                                                                                                   |
| D-OPEN-08 | Hosting providers and region                                                              | Proposed in D-040: one Oracle Always Free server in the region nearest the first users (for example US Midwest, Chicago), LiveKit Cloud free. Waiting for the owner                                                                                                                                                                            |
| D-OPEN-11 | Jurisdiction of incorporation                                                             | Owner and counsel                                                                                                                                                                                                                                                                                                                              |
| D-OPEN-12 | Native mobile and desktop apps                                                            | Web-first; revisit after beta                                                                                                                                                                                                                                                                                                                  |
| D-OPEN-15 | Buy a domain (connect.study or joinconnect.org were available)                            | Not yet; use a free subdomain under D-011                                                                                                                                                                                                                                                                                                      |
| D-OPEN-17 | May adults email meeting invitations to people under 18 they share no class with?         | Allowed today, as in any calendar; direct messages and calls between them are blocked. Consider sending such invitations to the parent for 12-year-olds                                                                                                                                                                                        |
| D-OPEN-18 | Keep the words of a deleted message for 30 days, hidden from everyone, only for a report? | Yes before children use Connect, after legal review and a line in the privacy policy. Not built: today the words are gone at once                                                                                                                                                                                                              |
| D-OPEN-19 | Should new classes ask a teacher to approve everyone who joins?                           | Consider it for classes with people under 18. Today the teacher can turn it on; it is off for a new class                                                                                                                                                                                                                                      |
| D-OPEN-20 | Who looks at urgent reports when the owner is asleep or away?                             | Name a second person before the beta, or state plainly how long an answer can take                                                                                                                                                                                                                                                             |
| D-OPEN-21 | Admit 12-year-olds before a lawyer has approved how a parent proves who they are?         | No: start with 13 and over. US rules (COPPA, 16 CFR 312.5) ask for more than an email when others can see what a child writes, as teachers and classmates do. Options later: the school consents, a card check, or a short video call. Also ask what happens to a child who turns 13 after a parent took permission back (today: still erased) |
| D-OPEN-14 | Whether and how a Pro plan exists                                                         | Defer until after private beta; if added, only for costly extra capacity or voluntary support                                                                                                                                                                                                                                                  |

Resolved: D-OPEN-05 and D-OPEN-10 (D-023), D-OPEN-01 (D-010), D-OPEN-04 (D-017), D-OPEN-02 and D-OPEN-09 (D-011), D-OPEN-06 (D-012), D-OPEN-13 (D-013).
