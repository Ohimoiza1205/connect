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
- **Status:** Proposed
- **Context:** Auth.js became part of Better Auth in 2025 and is now in maintenance mode, with Better Auth as the recommended path. Connect needs MFA, passkeys, session management and admin capabilities.
- **Decision:** Use Better Auth, self-hosted, with data in our PostgreSQL.
- **Consequence:** Re-verify library status and features in Phase 03 before adopting.

### D-008 Excalidraw plus Yjs, subject to spike
- **Date:** 2026-12-20
- **Status:** Proposed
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

## Open decisions (owner input needed)

| ID | Question | Recommendation |
| --- | --- | --- |
| D-OPEN-03 | Fair-use limits (participants, storage, recording retention) | Use the proposed values in `FEATURE_MATRIX.md`, then adjust to fit free tiers and load tests |
| D-OPEN-04 | Whiteboard foundation | Decide after Phase 03 spike |
| D-OPEN-05 | Admin as part of main app or separate deployment | Same codebase, separate subdomain and deployment for isolation |
| D-OPEN-07 | Source code licence (proprietary or open source) | Given the owner's non-commercial goals, consider AGPL-3.0 open source later; private for now |
| D-OPEN-08 | Hosting providers and region | Free-tier providers, one region near the first users, confirm in Phase 03 |
| D-OPEN-10 | Pull a thin meeting slice forward after Phase 05 | Yes, to de-risk WebRTC early |
| D-OPEN-11 | Jurisdiction of incorporation | Owner and counsel |
| D-OPEN-12 | Native mobile and desktop apps | Web-first; revisit after beta |
| D-OPEN-15 | Buy a domain (connect.study or joinconnect.org were available) | Not yet; use a free subdomain under D-011 |
| D-OPEN-14 | Whether and how a Pro plan exists | Defer until after private beta; if added, only for costly extra capacity or voluntary support |

Resolved: D-OPEN-01 (D-010), D-OPEN-02 and D-OPEN-09 (D-011), D-OPEN-06 (D-012), D-OPEN-13 (D-013).
