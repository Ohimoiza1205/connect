# Development log

Chronological record of phase work. Newest entries at the bottom. Each entry: date, phase, summary, decisions, open items.

## 2026-12-20: Phase 00, company and product initialization

**Summary**

- No existing repository was present. Created the Phase 00 documentation set: `CLAUDE.md`, `README.md` and 15 documents in `docs/`.
- No application code written, no dependencies installed, no services created, nothing deployed.

**Key outcomes**

- Product scope, system boundaries, requirements with IDs and priorities, acceptance rules.
- Feature matrix mapping every feature to a phase.
- Contextual product roles and separate staff roles with a strict no-content-access rule for Admin.
- Proposed modular monolith architecture with LiveKit, a Yjs collaboration server and a worker.
- Stack review: proposed stack kept, except Auth.js replaced by Better Auth (D-007), and Excalidraw plus Yjs made subject to a Phase 03 spike (D-008).
- Security, privacy and legal requirements, including consent records, recording consent, data rights and children's privacy gating.
- Roadmap with exit criteria for Phases 00 to 20.

**Open items for owner**

- See `DECISIONS.md` open decisions D-OPEN-01 to D-OPEN-13. Most important before Phase 01: name and trademark check (D-OPEN-01). Before Phase 03: repository hosting (D-OPEN-13).

**Next**

- Phase 01, branding and visual identity, after owner review.

## 2026-12-20: Phase 00 review, owner decisions

- Owner kept the name Connect (D-010), chose a free-tier, free-first model with a possible non-restrictive Pro plan (D-011), set the minimum age at 12 (D-012), and asked for a private GitHub repository cloned locally (D-013).
- Docs updated: company overview, product requirements (ACC-11, new ACC-12), feature matrix, privacy requirements, infrastructure, README, CLAUDE.md.
- Phase 01 started.

## 2026-12-20: Phase 01, branding and visual identity (proposal)

- Added `docs/BRAND.md` and three original logo options in `brand/logo/` (light and dark), with a preview in `brand/logo-options-preview.png`.
- Informal name check: "Connect" conflicts with Adobe Connect, GoTo Connect and McGraw Hill Connect in the same categories. Low risk for private use; plain-word trademark unlikely to register. Formal search needed before public launch.
- Domain availability checked: connect.study, joinconnect.org, connectmeet.org, connectroom.app and others available; nothing bought.
- Colour palette for light and dark themes with calculated WCAG contrast ratios; Inter typeface; voice and tone guide.
- Waiting on owner: logo choice, palette and type confirmation, domain decision.

## 2026-12-20: Phase 01 closed

- Owner chose logo A (Ring). Produced final outlined logo files, dark and single-colour versions, app icon and favicon in `brand/logo/`; moved other options to `brand/logo/options/`.
- Recorded D-014. Phase 02 started.

## 2026-12-20: Phase 02, UX flows and design system (proposal)

- Added `design/tokens.json` (all colour pairs contrast-checked), `docs/DESIGN_SYSTEM.md` (foundations, layout, components, required states, responsive rules, meeting shortcuts, accessibility checklist) and `docs/UX_SCREENS.md` (25-screen inventory mapped to flows, key screen specs).
- Built 9 static mockups (the sign-up mockup was later replaced by the prototype, see below) in `design/mockups/` (Home desktop and phone, pre-join, meeting, teaching on a whiteboard, class stream, student assignment, admin overview) with screenshots and an overview sheet. All labelled as mockups with sample data.
- Recorded D-015. Waiting on owner review before Phase 03.

## 2026-12-20: Phase 02 revision, seamless sign-in (D-016)

- Owner asked for a seamless sign-up and UI, with two reference videos (a 6-digit code verification flow and a polished travel app sign-in).
- Replaced the password sign-up with one passwordless flow (Google or email code) and built a clickable, animated prototype in `design/prototype/signup.html` with desktop and phone screenshots.
- Updated motion rules, design system (code input, logo loader, step transitions), flows F1 and F2, screens S1 to S4, requirements ACC-01, 03, 04, and security SEC-07. Removed the old static sign-up mockup.

## 2026-12-20: Phase 03, engineering architecture and repository setup (proposal)

- Owner approved the sign-in prototype ("fantastic, move on"); Phase 03 started.
- Monorepo with npm workspaces; Next.js 16.5 app in `apps/web` with design tokens as CSS variables (light and dark), self-hosted fonts, logo and loader components, button component, and an honest holding page ("Connect is being built").
- Security from day one: strict security headers and CSP (D-019), validated server environment (zod), `.env` files ignored, health endpoint with no caching.
- Deny-by-default permission module (`src/server/policy`) covering account, meeting, classroom and whiteboard roles from `USER_ROLES.md`, with 90+ unit tests.
- Tests: Vitest unit tests and Playwright end-to-end tests on desktop and phone, including axe accessibility checks in light and dark themes and a security header check.
- CI on GitHub Actions: format, lint, typecheck, unit, build, end-to-end, npm audit and gitleaks. First run passed. Dependabot set to weekly grouped minor and patch updates.
- Docker Compose for local PostgreSQL 17, Valkey 8 and Mailpit. Windows setup guide in `docs/DEVELOPMENT.md`.
- Whiteboard spike in `spikes/whiteboard`: Excalidraw plus Yjs sync works, with caveats (D-017).
- Recorded D-017, D-018, D-019; D-007 accepted, D-008 superseded.
- Waiting on owner: review, and a stylus test of the whiteboard spike on a tablet.

## 2026-12-20: Phase 03 closed, Phase 04 public website (proposal)

- Owner said "continue"; Phase 03 treated as approved. Dependabot's first eight update requests had already been closed by GitHub after the new grouped settings. A one-page stylus test of the whiteboard spike was shared with the owner (`spikes/whiteboard/tablet.html`).
- Built the public website in `apps/web/src/app/(site)`: Home, Features (with proposed fair-use limits), About, Contact, Help Center (questions only, no guides for unreleased features), System status (live checks per request), Security (only measures that exist, plus a reporting process), Accessibility statement, and draft Privacy Policy, Terms of Service, Acceptable Use Policy, Cookie Policy and Community Guidelines.
- Added `/.well-known/security.txt` (RFC 9116), optional `CONTACT_EMAIL` and `SECURITY_EMAIL` settings, and a status module with unit tests.
- Tests: 113 unit tests; 100 end-to-end tests on desktop and phone, including axe WCAG 2.2 AA scans of every page in light and dark, draft notices on every policy, a banned-claims scan, footer links, skip link, no cookies, and no requests to other servers.
- Recorded D-020 and open decision D-OPEN-16 (contact email). Nothing deployed.

## 2026-12-20: Phase 05, accounts and sign-in (proposal)

- Owner said "next". Built passwordless sign-in and sign-up following the approved prototype (D-016): email, 6-digit code with auto-advance and paste, resend timer, shake on a wrong code, logo loader between steps.
- New accounts give a name and birth month and year on one screen. Under 12 is stopped with nothing kept; age 12 waits for a parent's emailed approval; adults land on Home.
- Home (greeting and honest empty state) and Settings: profile, signed-in devices with sign-out, policy versions accepted, and account deletion with a 30-day grace period and undo.
- Database (PostgreSQL through Prisma 7) with the first migration. Security log with truncated IPs. Rate limits on code requests.
- Security headers reworked: per-request nonce CSP with no inline scripts allowed (D-021).
- Website updated: Sign in link, Home copy, Help answers, Security page, Cookie Policy (session cookie only after sign-in) and Privacy Policy (birth month and year, guardian email, truncated IPs), still drafts.
- Tests: 142 unit tests; 22 new sign-in end-to-end tests (desktop and phone) on a real database, alongside the website tests. CI now runs a throwaway Postgres.
- Recorded D-021 and D-022. Nothing deployed.

## 2026-12-20: Phase 05 closed, Phase 06 Connect Admin (proposal)

- Owner shown a roadmap page, chose to keep the plan order (admin before a meeting slice). Phase 05 treated as approved.
- Built Connect Admin at `/admin`: separate staff accounts with invitations, two-step sign-in (emailed code and authenticator app), 8-hour and 30-minute-idle sessions, six roles enforced on the server with 403 and logging.
- Modules: overview with real counts and system checks, people directory and account detail (every view logged), sign-up analytics, security view, append-only audit log with CSV export, feature flags with history, legal view, staff management, sign-up notification emails.
- Account actions with required reasons: pause, reactivate, sign out everywhere, mark for deletion. Paused people see a clear page.
- Tests: unit tests for TOTP (RFC vectors), encryption, the permission matrix, flags, session lifetime and the content boundary; 16 new end-to-end tests (desktop and phone) including a 403 for a support agent and axe scans of admin pages.
- Privacy Policy draft 0.3 discloses staff access and sign-up emails. Recorded D-023. Nothing deployed.
- Owner asked for Admin to be limited to them only (D-024): staff invitations switched off, roles kept and still tested.

## 2026-12-20: Phase 07, Home and meeting management

- Owner reviewed the call design page, decided how meetings work (D-025: links, ringing 1:1 calls, no passcode by default, lobby for guests and uninvited people, plain industry standard interface) and asked for feature tips and backgrounds (D-026). Then: "Build... make every good engineering decision. Build it all." Phase 06 treated as approved.
- Home now has New meeting (one click to a link), Schedule, a join box for links and codes, upcoming meetings and a tip card.
- Scheduling: title, date, time, length, time zone, repeat, invitees and security options (lobby, guests, optional passcode). Invitees get an email with a calendar invite; edits update it; cancelling sends cancellations. Meeting page with link, code, copy, .ics download, invite list (host only), edit and cancel.
- Meeting link page `/m/<code>` applies the lobby and passcode rules for hosts, invitees, other people and guests. The call itself is labelled as coming in Phase 08.
- Tips: "OK" and "Don't show tips again", plus a switch in Settings.
- Tests: unit tests for codes, time zones and daylight saving, recurrence, .ics, the join rules and tips (217 in total); 12 new end-to-end tests (desktop and phone) including invitation emails, lobby rules, passcodes, cancellation and axe scans. Full end-to-end suite passes.
- Recorded D-027. No new dependencies. Nothing deployed.

## 2026-12-20: Phase 08, video and audio calls

- Real calls through LiveKit: pre-join with camera preview, device choice, microphone level and help when the browser blocks the camera; guests type a name.
- Lobby: invited people go straight in, others wait until the host admits or denies them; the host gets a notice with Admit all.
- In the call: even gallery with a blue outline on whoever is talking, mute and camera buttons, raise hand, chat that is not saved, People panel, weak-connection and reconnect messages, a button when the browser blocks sound, phone layout.
- Host controls: admit, deny, mute, mute all, remove (cannot rejoin), lock, end for everyone.
- Background effects (D-026): slight blur, blur and four built-in backgrounds, processed on the device with files served from our own site. In-call tips after two minutes, never while talking.
- Tests: 229 unit tests; real two-person call tests on desktop and phone (lobby, chat, hands, blur, remove, end) and a 10-person load check (all joined in under 0.6 s locally). CI now runs a LiveKit server.
- Recorded D-028. New dependencies: livekit-client, livekit-server-sdk, @livekit/track-processors. Nothing deployed: hosting needs the owner's LiveKit account.

## 2026-12-21: Phase 09, whiteboards and teaching tools

- Boards page with your boards and boards shared with you; New board opens a full-screen board you can rename.
- Live drawing with Excalidraw: pen, shapes, text, arrows, eraser, laser pointer, other people's pointers with names, undo of your own changes, view-only mode.
- Sync server (`apps/collab`, Hocuspocus) saves as you draw; status shows "All changes saved", "Saving…" or offline.
- Versions: automatic every 10 minutes while drawing, Save version, restore (current board saved first, undoable).
- Import a PDF (up to 30 pages) or an image to write on; download as PNG or SVG.
- Sharing by link (off, view, draw), with per-person changes and removal; access changes take effect within a second.
- In meetings: a Whiteboard button; the host opens it for everyone and can let only themselves draw; video moves to a strip beside it.
- Privacy Policy draft 0.6 discloses boards. Tests: 258 unit tests (including the sync server and binding); new end-to-end tests for sharing, live sync under 1 s, PDF import, versions, access removal and the meeting board. CI starts the sync server.
- Recorded D-029. Nothing deployed: hosting the sync server needs the owner.

## 2026-12-21: Phase 10, screen sharing and annotations

- Phase 09 CI fixed: the call test left background blur running, which starved the 2-core runner so the guest never saw the host. Blur is now turned off after its check (commit fa98f7d, CI green).
- Screen sharing (SHARE-01, SHARE-02): Share screen button on computer browsers, presenter layout with a video strip, "with sound" when tab audio is shared, one presenter at a time.
- Share permissions (SHARE-04): new `meeting.screenShare` column (migration `screen_share`), scheduling form option, People panel switch for the host, media token sources, live permission updates, host "Stop their share". Audited.
- Annotations (SHARE-03): `components/call/annotations.ts` (rules, unit tested) and `share-stage.tsx`.
- Speaker view (AV-05). New tip: "Show your screen". Privacy policy draft 0.7 mentions screen sharing.
- Tests: unit tests for annotations, share helpers and message validation; `e2e/share.spec.ts` (share, draw, host clears, host stops a share, host-only sharing refused by the server, host presents). Decision D-030.

## 2026-12-21: Phase 11, classrooms

- Data: `classroom`, `class_member`, `class_invite`, `class_post`, `class_comment`, `class_material`, `stored_file`, `file_blob` (migration `classrooms`).
- Server: `src/server/classes` (service, codes, upload checks), actions in `src/server/actions/classes.ts`, upload and download routes (`/api/classes/[id]/files`, `/api/files/[id]`). Policy: `view` action and archived rule; boards opened through a class (teachers edit, students view).
- Pages: Classes list with join box, Create class, join link, email invitation, and class pages (Stream, Classwork, People, Settings) under `(app)/classes`. Classes added to the navigation.
- Class meeting: standing meeting for each class, members skip the lobby.
- Tests: permission matrix with archive and settings rules, class code and upload safety unit tests, `e2e/classes.spec.ts` (full teacher and student flow, outsider gets 404, approval, invite bound to address, class meeting, removal, archive) and a phone and accessibility check. Decision D-031. Privacy policy draft 0.8 covers classes.

## 2026-12-21: Phase 12, assignments, submissions and grading

- Data: `assignment`, `assignment_attachment`, `submission`, `submission_item`, `submission_comment` (migration `assignments`).
- Server: `src/server/assignments` (rules, unit tested; service; formatting), actions in `src/server/actions/assignments.ts`, upload routes for attachments and student work, CSV export at `/api/classes/[id]/grades`. Policy gained `submit_work` and `private_comment`; whiteboards gained a `reviewer` class role so teachers can view students' boards.
- Pages: assignments on Classwork, Create and Edit (with delete), the assignment page (teacher: attachments and student work table; student: Your work, turn in, unsubmit, returned grade, private comments), a grading page per student with previous and next, and a Grades tab (gradebook for teachers, own grades for students).
- Tests: rules and formatting unit tests, `e2e/assignments.spec.ts` (create, attach, hand in, unsubmit, draft versus returned grades, private comments, student file upload and access, gradebook, CSV, closed late work) and a phone and accessibility check. Decision D-032. Privacy policy draft 0.9 covers assignments and grades.

## 2026-12-21: Phase 13, messages, notifications, calendar and calls

- Data (migration `messages_notifications`): `notification`, `notification_setting`, `reminder_sent`, `conversation`, `conversation_member`, `direct_message`, `user_block`, `user_report`, `direct_call`, and `user.calendarTokenHash`.
- Notifications: `src/server/notify` (types with email defaults, signed unsubscribe, service), the Notifications page with unread count in the header, Settings, Notifications, `/unsubscribe` and `/api/unsubscribe`. Hooked into class posts, join requests, assignments, turn-in, return, private comments and meeting invitations.
- Calendar: `src/server/calendar`, `(app)/calendar` (two-week agenda), private feed at `/api/calendar/[token]`, `occurrencesBetween` and `buildFeed` (unit tested).
- Jobs: `src/server/jobs` (reminders, call expiry, clean-up), `POST /api/jobs/tick` with `JOBS_SECRET`, `npm run worker`.
- Messages: `src/server/messages` (contact rules unit tested), `(app)/messages`, file sending, delete, block, report; blocked list in Settings, Privacy; Admin, Reports with the `handle_reports` permission.
- Calls: `src/server/direct-calls`, Call button, incoming call dialog in the app layout, caller status in the call.
- Tests: `e2e/messages.spec.ts` (notification email and unsubscribe, forged link refused, calendar and feed reset, reminder from the jobs endpoint, messages with a file, outsider gets 404, ringing call declined, report and block) plus a phone accessibility check. Decision D-033. Privacy policy draft 0.10.

## 2026-12-21: Phase 14, advanced meeting controls

- Data: meeting permission columns and breakout state, attendee `breakout` and `talkAllowed` (migration `meeting_controls`).
- Server: `src/server/calls/rules.ts` (who may send what, room names, even assignment), `breakouts.ts`, moderate route extended (co-hosts, stop video, permissions, Allow to talk), new `/api/meetings/[code]/breakouts`, lobby and board routes accept co-hosts, jobs tick closes timed rooms.
- Call screen: People panel with "Let participants" switches and a per-person menu, Rooms panel, room label with countdown, messages to all rooms, noise suppression switch in Effects, reconnect between rooms.
- Tests: rules, message parsing and permission unit tests; `e2e/controls.spec.ts` (chat off, unmute off, Allow to talk, breakout rooms with message, join and close, co-host). Existing call and share tests updated. Decision D-034 (includes the E2EE evaluation). Privacy policy draft 0.11.

## 2026-12-21: Phase 15, recording, captions and transcripts

- Data: `meeting.recordingSince`, `meeting.recordingBy` and `meeting_recording` (migration `recording`).
- Server: `src/server/calls/recording.ts`, `/api/meetings/[code]/recording`, recording state in the `/enter` reply and on the join page, stale notices cleared by the jobs tick, "end" closes recordings.
- Call screen: Record and Stop recording (hosts and co-hosts, desktop browsers), recording dialog with Leave, Recording label, notice on the join screen, Captions button with on-device captions, transcript file. Helpers in `recorder.ts` and `captions.ts`.
- Tests: recorder, captions and message unit tests; `e2e/recording.spec.ts` (notices for people in the call and joining, guest cannot record, file saved). Decision D-035, DPIA draft `docs/DPIA_RECORDING.md`, privacy policy draft 0.12.

## 2026-12-21: Phase 16, privacy, legal and security infrastructure

- Download my data: `src/server/privacy/export.ts` and `zip.ts`, route `/api/account/export`, section in Settings, Privacy.
- Erasure and retention: `src/server/privacy/deletion.ts` and `retention.ts`, run by `/api/jobs/tick` (erasure every tick, retention hourly).
- Policy changes: `reacceptFrom` and `changes` on legal documents, `/policy-update` page, `policiesToAccept` in `src/server/consent.ts`, check in `requireActiveUser`. Privacy policy draft 0.13.
- Admin, Legal shows downloads and erasures. Audit actions `data_exported`, `account_erased`, `policies_accepted`.
- Tests: zip, retention, consent and version unit tests; `e2e/privacy.spec.ts` (download, rate limit, policy update, delete and erase). Decision D-036, review `docs/SECURITY_REVIEW.md`.

## 2026-12-21: Website redesign (landing page and 404)

- Owner asked for a far more creative landing page and a standout 404 page, with 15 Instagram references (Ramp-style product-as-hero, colour chapters, italic serif accents, high-craft micro-interactions, playful 404s).
- New home page: hero "Everyone you need, in one room." with a live product film (pause, chapters, reduced-motion still), three colour chapters with try-it demos, big-type promises, an honest "Where things stand" list (Classroom building now, public launch later), final call to action. Components in `apps/web/src/components/landing`.
- New 404 page: drag the Connect dot back into its ring to reconnect.
- `npm run film:record -w @connect/web` exports the film as MP4 (wide or vertical for reels).
- Tests: unit tests for the film timeline; `e2e/landing.spec.ts` (film controls, reduced motion, demos, font served, 404 status, drag and keyboard reconnect, axe in light and dark). Website axe tests now use reduced motion so reveals do not catch text mid-fade. Decision D-037.

## 2026-12-21: Phase 17, monitoring, analytics and IT operations

- Data: `job_run` and `ops_alert` (migration `operations`); staff sign-up emails can be "daily".
- Server: `src/server/ops` (health checks, job recording, alert rules and alerts, live meetings, class and storage counts, usage report, daily summary, JSON logs); `/api/health/ready`; the jobs tick records every run and runs alerts every 5 minutes and the summary daily; the sync server answers signed `/internal/stats`.
- Admin: Operations page (alerts, services, jobs, live meetings with emergency end, use, classes, storage, costs note, usage CSV), open alerts on Overview, first-use count on Sign-ups, daily summary option in My settings.
- Status page checks video calls and whiteboards when they are set up.
- Docs: `docs/RUNBOOKS.md`, monitoring in `INFRASTRUCTURE.md`, decision D-038.
- Tests: alert rule, CSV and room-name unit tests; content boundary test now covers operations code; `e2e/operations.spec.ts` (readiness, alert raised and emailed and handled, live meeting ended by staff, usage report).

## 2026-12-21: Phase 18, testing, performance and accessibility

- New suites: `e2e/a11y.spec.ts` (every app and Admin page, light and dark, desktop and phone), `e2e/authz.spec.ts` (strangers, students and signed-out visitors against pages and APIs), `e2e/perf.spec.ts` (JavaScript and paint budgets per screen); two new sign-in tests in `accounts.spec.ts`.
- `scripts/load-http.mjs` for HTTP load; the 10-person call check was run again.
- Fixes: class tabs no longer make phones scroll sideways; sign-in returns people to the page they asked for; the readiness check reuses results for 5 seconds.
- Report in `docs/QUALITY_REPORT.md`. Decision D-039.

## 2026-12-21: Phase 19 prep, hosting plan and deploy setup (D-040)

The owner chose to see a hosting plan before anything goes live.

- Compared free tiers (Oracle Always Free, LiveKit Cloud, Neon, Vercel Hobby, Resend) from the providers' own pages. Recommended one Oracle Always Free Arm server with Docker Compose, LiveKit Cloud free for video and Gmail SMTP: $0 a month (`docs/HOSTING_PLAN.md`).
- Added `Dockerfile`, `.dockerignore`, `deploy/compose.yml` (Postgres, migrate, web, collab, worker, Caddy, daily backups), `deploy/Caddyfile`, `deploy/backup.sh`, `deploy/production.env.example`.
- Added the production settings check `npm run preflight -w @connect/web` with unit tests.
- Wrote the owner's step list `docs/GO_LIVE.md`.
- Tested in the container: image builds, migrations apply to an empty database, readiness reports database, whiteboards, jobs and email ok, worker jobs run, Caddy serves HTTPS and upgrades the whiteboard WebSocket, a backup is written. Video was not configured (needs the owner's LiveKit Cloud keys).
- Nothing deployed, no accounts created.

## 2026-12-21: Website redesign, light and structured (D-041)

- Owner found the site busy, dark and "AI looking" and asked for a real company site that can stand next to Zoom, with much less text.
- Every public page rebuilt on one structure: notice line, sticky header (Features, Security, Help, About, Sign in, Start free), single-message sections alternating white and light grey, plain footer. Always light, whatever the system theme.
- Home: hero with "Start a meeting" and a working join box (`src/server/actions/join.ts`), a large meeting picture, rows for Meetings, Whiteboard and Classroom, six essentials, audiences, privacy, closing call to action.
- Product pictures drawn in HTML (`src/components/site/shots.tsx`), scaled with container units.
- Features, About, Help, Security, Contact, Status, Accessibility and policy pages tightened and brought up to date. 404 kept (drag the dot back into the ring) in the light style.
- Removed the product film, its export script, the try-it demos and the serif font.
- Tests: `e2e/landing.spec.ts` now covers the join box, the forced light theme and picture descriptions, plus the 404; website headings updated.

## 2026-12-22: Website with real people and motion (D-042)

- Owner asked for real people and a page that moves and can be played with, like Stripe, Netflix and Vercel.
- Added 7 short Pexels clips and 3 photos (credits in `docs/MEDIA_CREDITS.md`), served from our own site.
- Home rebuilt around a live sample call (`components/site/live-call.tsx`), a sticky scroll story (`story.tsx`), five working demos (`demos.tsx`), photo audience cards and a moving wall of people (`people-wall.tsx`). Sections fade in once (`reveal.tsx`).
- Drawn faces in the product pictures replaced with the real clips (`shots.tsx`, `auto-video.tsx`).
- One pause switch for all moving pictures (`lib/site-motion.ts`); reduced motion starts everything still.
- Tests: `e2e/landing.spec.ts` covers playing and pausing the call, pinning, reduced motion, the demos and the media files; the accessibility sweep passes.

## 2026-12-23: Separate sign-up screen (D-043)

- Added `/sign-up`, linked both ways with `/sign-in`. "Start free", "Start a meeting" and the phone menu lead to it, and meetings that need an account offer it.
- The page someone came for is kept through sign-up and the welcome step.
- `safeNext` now refuses control characters, which browsers drop and which could have turned a path into another site's address.
- Tests: three new account tests, and `/sign-up` added to the accessibility and performance suites.

## 2026-12-23: Website rebuilt around one drawing (D-044)

- Home: `components/site/lesson` (stage, drawing, state, scenes), `door.tsx`, `keepsake.tsx`. Styles for the website live in `components/site/site.css`, loaded by the `(site)` layout only.
- Features, About, Help, Contact, Security and Status rewritten; four samples in `feature-demos.tsx`.
- Accessibility fixes: pausing now stops everything, focus is no longer lost, forced colours keep button edges, reduced motion downloads no video, the phone menu closes with Escape.
- Works without JavaScript, down to 320 px. Link previews, robots, sitemap and manifest added.
- Tests: `e2e/landing.spec.ts` and `e2e/website.spec.ts` rewritten and extended, plus unit tests for the drawing.
- Second pass the same day: touch drawing, step tracking and focus fixed, claims corrected, a live closing board (`keepsake.tsx`), pen sketches (`sketch.tsx`), and unused website CSS removed from `globals.css`.
- Third pass: people react when the drawing is finished, the board stays pinned on phones, one feature list, and `/boards/keep` turns the drawing into a real whiteboard (`e2e/kept-drawing.spec.ts`).

## 2026-12-23: The signed-in app redesigned (D-045)

- New shell, Home, sign-in, Messages, Calendar, Meetings, Classes, Whiteboards, Notifications and Settings screens, for computers and phones.
- New: invite by name, send a meeting link by WhatsApp or email, past meetings, keep a copy of a meeting's whiteboard, hand in a copy of any whiteboard, grade one student after another, Appearance setting.
- Fixed: a conversation with an erased account broke the page; an odd week in the calendar address broke the page; reminders missed people who joined Connect after being invited; students could not open their class meeting's page; ending a meeting forgot who was there; form problems emptied the meeting form; messages were marked read in hidden tabs.
- Placeholder sentences about later features removed.

## 2026-12-23: Security hardening, round 1 (D-046)

- Owner asked for an overnight hardening of the whole app. Findings, debate and results: `AUTONOMOUS_LOG.md`.
- Migration `20261223083000_security_limits`: adds `rate_bucket`, drops `email_send_log`, adds `user.deletionByStaff`, `staff_login_code.browserHash` and indexes, and resets stored class co-host roles.
- New settings, both optional: `TRUSTED_PROXY_COUNT` (web) and `WEB_INTERNAL_URL` (whiteboard server).
- Optional at launch: in LiveKit Cloud, add a webhook to `https://<app>/api/livekit/webhook`.
- Tests: `e2e/hardening.spec.ts`, plus unit tests for roles, account states, addresses, bodies and the whiteboard server.

## 2026-12-23: Reliability, round 2 (D-048)

- Email outbox (`src/server/email`, table `email_job`): saved, encrypted, retried, never sent twice, with a daily limit that keeps room for sign-in codes. New setting `EMAIL_DAILY_LIMIT`.
- Each background job runs on its own and is retried when it fails. The worker never runs two at once and stops cleanly.
- Error pages (`app/error.tsx`, `app/global-error.tsx`, Admin's own) and error counts (`error_count`, `src/instrumentation.ts`). Wrong settings stop the server at start.
- New alerts: email not going out, failed pages, late backups, failed test restore.
- `deploy/`: backups that check themselves and are restored weekly, memory and log limits, health checks for every service, internal addresses closed to the internet. Built and started in Docker.
- Migrations: `20261223100000_email_outbox`, `20261223110000_error_count`, `20261223120000_email_topic`.

## 2026-12-23: App, round 2 (D-047)

- Meetings: plan, notes and to-dos (`src/server/meetings/notebook.ts`, `/api/meetings/[code]/notes`, `/api/me/todos`), in the call, on the meeting page and on Home. Migration `20261223130000_meeting_notebook`.
- Call screen rebuilt around people, with a More menu, a host's waiting notice and clear leaving.
- Schoolwork: autosave (`src/lib/autosave.ts`), drafts private to the student, grading one after another, a gradebook that can be filtered and used with arrow keys, reminders to students who have not handed in.
- Search and planning by typing (`src/server/search`, `src/lib/plan-line.ts`), and a not-found page inside the app.
- Whiteboard page: one row of controls, and a drawing opens fitted to the screen.
- Fixed 13 defects found by fresh reviewers.
- Tests: `e2e/notebook.spec.ts`, `e2e/search.spec.ts`, and unit tests for autosave, planning lines, to-do lines, note days and search ranking.

## 2026-12-23: Admin, round 3 (D-050)

- New first page "Today", reports as cases, "Pause features", Live calls, Usage, one menu for computer and phone, tables that stack on a phone, times in the reader's own time zone.
- Migrations: `20261223140000_admin_rework` (`brake`, report outcome, reports outlive accounts), `20261223141000_meeting_closed_until`.
- Tests: `e2e/admin-cases.spec.ts`, `e2e/pause-features.spec.ts` (own copy of the app, `e2e/own-app.ts`), and unit tests for the 24-hour lines, handled alerts and which fields operations code may read.

## 2026-12-23: Security, round 4 (D-052)

- Review of the app track's new features (search, notes, drafts, invites by name): six findings, fixed on its branch.
- Uploads sent together can no longer exceed a person's space. The data download no longer loads a whole account into memory. The zero character no longer breaks saving.
- New reports are emailed to the owner, without any detail.
- Tests: `e2e/report-email.spec.ts`, one more in `e2e/hardening.spec.ts`, unit tests for `clean.ts` and the ZIP writer.

## 2026-12-23: App, round 3 (D-049)

- Written words: versions on every save, a choice when two differ, unsent messages kept in the tab.
- Direct calls: one press to call, Voice only, clear endings, hanging up reaches the other side at once.
- Classes: "is meeting now" on Home and in Classes, a class code works in the join box, a list sorted by news, stream in pages, classwork as Coming up and Past.
- Whiteboards: tiles with a picture of the drawing. Messages, Grades and the meeting page are simpler.
- Migration: `20261223150000_meeting_visit`.
- Tests: `e2e/drafts.spec.ts`, `e2e/direct-call.spec.ts`, `e2e/class-live.spec.ts`, and unit tests for drafts, call endings, board pictures and time zone names.

## 2026-12-23: App, round 4 (D-051)

- Fifteen defects from a tester fixed: lost connections, double presses, crossed calls, work taken back during grading.
- Missed calls on Home with a note, "Where you left off" for hosts, emails for changed meeting times, class invitations for 150 people, assignments in the class stream, shorter class pages on phones.
- No migration.
- Tests: `e2e/awkward.spec.ts`, and `/api/calls/note` in the access suite.

## 2026-12-23: Restoring, round 6 (D-054)

- `deploy/restore.sh` brings a backup back, keeps decisions made since, and can be undone. Mounted in the backup container.
- Runbooks: restore rewritten, new sections for a lost server and a lost authenticator. `GO_LIVE.md` step 9: encrypted copies, and a copy of `deploy/.env`.
- `upgrade-insecure-requests` is not sent when `APP_URL` starts with `http://`: Safari then loaded no styles or scripts on localhost.
- Test: `e2e/restore.spec.ts`. No migration.

## 2026-12-23: Website, round 15 (D-057)

- `/check`: a camera, microphone and speaker check to do before a call, or to send to someone.
- Clearer words on the page before a call when the browser blocks a device, for each kind of browser (`src/lib/media-help.ts`).
- CI runs the browser tests in two parts. No migration, no new dependency.
- Tests: `e2e/check.spec.ts`, `src/lib/media-help.test.ts`.

## 2026-12-23: Website, round 16

- Text sizes and layout widths on the website follow the visitor's own text size. No migration, no new dependency.
- Test: `e2e/large-text.spec.ts`.

## 2026-12-23: App, round 5 (D-055)

- Calls: hands from breakout rooms, honest camera and connection states, whiteboard and chat that survive leaving and changing rooms.
- Whiteboards open on the pen, in Connect's own look, and connect again by themselves.
- Every signed-in page holds at 24 px text on a 320 px phone. Focus, announcements and contrast themes improved.
- Redrawn: the pupil's assignment page, the class page, the first Home, a meeting's page.
- New: "Share with <class>" gives a class a picture of the lesson's whiteboard. Migration `20261223180000_board_shared`.
- Open: calls in Safari on a real device; a policy line about drawings in shared pictures (lawyer).

## 2026-12-23: App, round 6 (D-059)

- Calls show in Messages, missed calls lead to the person. Hands in breakout rooms are kept by the server.
- Settings as a list on phones, text size, switches for emails. Meetings page and calendar redrawn.
- Call alerts for when Connect is closed, off until the server has keys. Web manifest and icons, so Connect can go on a Home Screen.
- Migrations `20261223190000_hand_at`, `20261223200000_last_call`, `20261223210000_call_alerts`.
- Tests: `e2e/alerts.spec.ts` (plays the push service), `src/server/push/*.test.ts`.
- Open: call alerts on real phones; whether push services are sub-processors (lawyer).

## 2026-12-23: Sessions of a meeting, round 7 (D-056)

- Meetings with a passcode let in nobody but the host: the cookie had the wrong path. Fixed.
- What a host decides now counts for one session. Handed to the app track, whose branch has the calls code. Migration `20261223170000_meeting_session`.

## 2026-12-23: Admin answers, round 8 (D-058)

- `src/components/admin/result.tsx` and `useAdminForm`: results that outlive their form, and typed text that survives an error.
- `src/server/admin/audit-log.ts`: filters by day in the owner's time zone, pages, complete CSV.
- `src/server/email/account-notice.ts` and `history.ts`. New email kind `account_notice`. No migration.
- Test: `e2e/admin-answers.spec.ts`.

## 2026-12-23: Website, round 17

- `/check`: names the blocked or busy device, counts in, never starts on a hidden page, recovers from interrupted playback.
- Security has a "Ready for a school? Not yet." section (`/security#schools`). Update it when an item is done.
- No migration, no new dependency. Tests extended in `e2e/check.spec.ts` and `e2e/large-text.spec.ts`.

## 2026-12-23: Website, round 18 (D-062)

- `apps/web/src/components/early`: presses and typing before the scripts arrive are remembered and carried out once. In the root layout, so on every page.
- Features: its first picture loads first. `AutoVideo` with `eager` now also asks for priority.
- No migration, no new dependency. Test: `e2e/early-press.spec.ts`.

## 2026-12-23: Website, rounds 19 and 20

- Help: calls, missed calls, codes that never come, text size. Answers with an `id` can be linked to.
- `/check` tried in Firefox: silence is only judged when the browser could measure it.
- No migration, no new dependency.

## 2026-12-23: Updates that people do not notice, round 9 (D-060)

- `deploy/update.sh` (put out, go back, change settings), `scripts/keep-static.mjs`, required `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`, Caddy settings in `deploy/caddy/`.
- Whiteboards keep what was drawn while there was no connection, also when the app is back later than the whiteboard server.
- Closing a tip in a call goes through `/api/me/tips`. Leaving the page while recording asks first.
- Rules for migrations, checked by `src/lib/migrations.test.ts`. No migration.
- Tests: `e2e/update.spec.ts`, `src/lib/keep-static.test.ts`.

## 2026-12-23: Problems in browsers, round 10 (D-061)

- `src/instrumentation-client.ts`, `src/lib/problem.ts`, `src/lib/report-problem.ts`, `/api/problems`, `src/server/ops/problems.ts`. Hanging up while a call connects no longer ends in "disconnected".
- New list in Admin, Operations: "Reported by browsers". New alert `browser_reports`. No migration.
- Tests: `e2e/problems.spec.ts`, `src/lib/problem.test.ts`.

## 2026-12-23: Blocking, reporting, removing people, round 11 (D-063)

- `src/server/safety` (`blockPerson`, `fileReport`, `peopleMet`), page `/report`, reports from inside a call at `/api/meetings/[code]/report`.
- `removeMember` records removals, `CANNOT_REACH` is the one sentence for every refusal, `mayBeInCall` checks every entry to a direct call, `dropSignedOut` ends calls of signed-out devices.
- Migrations `20261223230000_safety` and `20261223232000_left_and_blocked_name`. `deploy/restore.sh` carries removals over.
- Tests: `e2e/safety.spec.ts`, more in `authz`, `a11y`, `restore`.
- Open: D-OPEN-18, D-OPEN-19, D-OPEN-20.

## 2026-12-23: Website, round 21

- `site.css`: size steps for large monitors that respect the text size setting, a layout for phones held sideways, distances in rem.
- No migration, no new dependency. Tests in `e2e/large-text.spec.ts`.

## 2026-12-23: Website, rounds 22 to 24

- The site as a screen reader speaks it, and claims on Security, Help and Features corrected against the code.
- Early presses are judged for each part of a page. `/draw` can fold a page (`folded` in `src/lib/pass-drawing.ts`; links made before still open).
- Browser tests on GitHub run in four parts. No migration, no new dependency.

## 2026-12-23: App, round 7 (D-064)

- The call redrawn for six screen shapes, 12 defects of round 6 fixed.
- Assignments get their files before the class sees them. PDFs, photos and whiteboards open on the page, and teachers write on them: `src/components/classes/marked-work.tsx`, `src/lib/marks.ts`, `src/server/assignments/marks.ts`.
- Homework whiteboards lead back to the homework. Whiteboards are shared by name. One person can be given the pen in a call.
- Home leads with the most pressing work when no meeting is ahead. Class tiles say 10M instead of Yea.
- Migrations `20261223220000_assign_later_and_marks`, `20261223221000_draw_allowed`.
- Tests: `e2e/grading.spec.ts` (computer and phone), `src/lib/marks.test.ts`, more in `e2e/board.spec.ts`.
- Open: marking with a real stylus.

## 2026-12-23: App, round 8 (D-065)

- One date of a repeating meeting can be moved, left out and put back: `src/server/meetings/series.ts`, `components/meetings/one-date-form.tsx`.
- Honest emails about changes, times on the reader's clock (`src/server/notify/when.ts`).
- Meetings lists with people and drawings (`src/server/meetings/faces.ts`), search in meeting notes, "Not here yet" in a call (`src/server/calls/missing.ts`), a word about double booking (`/api/me/busy`).
- Migrations `20261223240000_one_date`, `20261223241000_news_time`.
- Tests: `src/server/meetings/series.test.ts`, more in `e2e/meetings.spec.ts`, `e2e/search.spec.ts`, `e2e/call-truth.spec.ts`.
- Open: answering an invitation, more kinds of repeat.

## 2026-12-23: Parents of 12-year-olds, round 12 (D-066)

- `src/server/guardian.ts`, `src/server/parent-access.ts`, page `/parent`, a new question page for parents, a waiting page that moves on by itself.
- Permission can be taken back (a week to undo). Staff can close the parent page or ask for another parent.
- `src/server/lock-user.ts`: decisions of parents, staff and the clean-up about one account take turns.
- Migration `20261223240000_parent_page`. `deploy/restore.sh` carries withdrawals and finished sign-ups over.
- Privacy policy 0.17 and terms 0.2 (drafts).
- Tests: `e2e/parent.spec.ts`, more in `accounts`, `restore`, `a11y`.
- Open: D-OPEN-21.

## 2026-12-23: Website, rounds 25 to 30

- Features: teachers' marks in the classroom sample, and Sam draws back on the whiteboard sample (`src/components/site/draws-back.ts`).
- `/practice`: a practice call made for one person, inside a link (`src/lib/practice-link.ts`, `src/components/site/practice-for.tsx`).
- `src/lib/link-code.ts` reads the part of a link after the # for `/practice` and `/draw`.
- `/accessibility` is a call to use in three ways (`src/components/site/heard-call.tsx`). Its words are those of `components/call/in-call.tsx`.
- Twelve defects of the newest parts fixed (round 27), ten more in round 28.
- Round 30: two fresh reviews of every page. The pinned board on phones, typing on `/practice`, the staff view on Security, `skip-link.tsx`, text at 200% on a 320 px phone (`e2e/large-text.spec.ts`).
- Tests: `e2e/practice.spec.ts`, `src/lib/practice-link.test.ts`, `src/lib/link-code.test.ts`, `draws-back.test.ts`.
- Open: a try on a real iPhone and Android phone, the main button before opening.

## 2026-12-23: "I can't come", and the first hour on a phone, round 9 of the app (D-067)

- `src/server/meetings/absence.ts`, page `/invitation/[id]`, "Can't come" for the host on the meeting, in lists and in the call.
- `src/lib/keep-form.tsx` keeps new meetings, classes and assignments through a reload. `src/lib/spell.ts` reads codes out.
- Calls ring before and after a call, Back asks first, "Take back" on the newest message, a small color panel on phones.
- `src/server/meetings/vtimezone.ts`: calendar files carry their time zone.
- Migration `20261223250000_cant_come`.
- Tests: `e2e/first-hour.spec.ts`, more in `e2e/meetings.spec.ts`.

## 2026-12-23: One consistent look, and never late, round 10 of the app (D-069)

- Join button on every page around the start of a meeting: `src/lib/soon.ts`, `src/server/home/soon.ts`, `/api/me/next`, `src/components/app/soon.tsx`.
- Two page widths, 16 looks for people, `MemberMenu` in a class, calendar columns, selects, class tabs.
- No migration. Tests: `src/lib/soon.test.ts`, `e2e/soon.spec.ts`.

## 2026-12-23: Security and reliability, rounds 13 and 14 (D-068)

- Round 13: the app's round 8 read as an attacker. One person's meetings can send 600 emails a day in all, and people who were sent away are not called back.
- Round 14: class work outlives its teacher, unsaved whiteboards are kept and retried, whiteboard versions thin out with age, returned grades leave a trace, disk space and free video minutes are watched, old backups make room.
- New alerts: disk, unsaved whiteboards, video minutes, each with advice in Admin and in `docs/RUNBOOKS.md`.
- `docs/GO_LIVE.md`: the server keeps using its deploy key, so `deploy/update.sh` can fetch.
- Migration `20261223260000_nothing_silent` (`returned_grade`, `call_minutes`). New optional setting `LIVEKIT_MONTHLY_MINUTES`.
- Tests: `e2e/kept-work.spec.ts`, `apps/collab/src/server.test.ts`, `src/lib/backup-script.test.ts`, more in `src/server/ops/rules.test.ts`.

## 2026-12-23: Round 15, before the first real server (D-070)

**Summary**

- One person gets a share of the day's email, saved whiteboard versions have a size, guests from one network a number. Parent approvals and alerts have a reserve of their own.
- News about a class that ends is always true, whoever leaves or stays.
- `docs/GO_LIVE.md` corrected in 12 places, `npm run preflight` finds the usual first mistakes, and `deploy/update.sh` says whether both addresses can really be opened.
- Tests: `e2e/shares.spec.ts`, more in `e2e/kept-work.spec.ts` and `e2e/email.spec.ts`. No database change.

## 2026-12-23: Worksheets, and nothing lost to a bad connection, round 11 of the app (D-071)

- Whiteboards: one undo for each stroke, locked pages, own copies for students, step by step, own whiteboards in a call. Fixed: deleting several strokes could delete others (`packages/whiteboard-sync/src/diff.ts`).
- Lost answers: `src/server/once.ts`. Dropped calls return by themselves. Offline links stay on the page. Older messages than the newest 200 can be opened.
- Leaving a class asks first. The safe answer of every such question has the focus.
- No migration. Tests: `e2e/worksheet.spec.ts`, `e2e/lost-answer.spec.ts`, `src/lib/steps.test.ts`, `src/lib/fresh-ids.test.ts`, `src/server/once.test.ts`, more in `packages/whiteboard-sync/src/diff.test.ts`.

## 2026-12-23: Several pages, and looking before restoring, round 12 of the app (D-073)

- Whiteboards with several pages open on the first one and have page buttons. Teachers mark them at full width.
- Earlier versions are shown before they are restored. Fixed: a restore went ahead when the current whiteboard could not be saved.
- No migration.

## 2026-12-23: Admin looks like a console (D-076)

- New frame, Today and every other Admin page after the owner's feedback. No migration, no new dependency.
- Checked at 390, 768, 1024, 1280, 1440 and 1920 px, light and dark: no page scrolls sideways and no table is cut off.

## 2026-12-23: Round 16, a private test by invitation (D-072)

- Admin, Who can join: open to everyone, or only people who were invited there or by a member by email. `src/server/admission.ts`, `src/server/admin/joining.ts`.
- A restore puts people who joined since the backup back on the list. Two clean-ups at once no longer report a failure.
- Migration `20261223270000_by_invitation` (`signup_invite`).
- Tests: `e2e/joining.spec.ts`, more in `e2e/restore.spec.ts`, `src/lib/addresses.test.ts`.

## 2026-12-24: Short pages and a plainer website (D-077, D-079)

- About half of the words on the website are gone, and helper text is shorter across sign-in, the app and Admin.
- New Home with tabs, picture cards, a photo and a row of facts. Tinted panels on Features, About, Security and Accessibility.
- No migration, no new dependency. Browser tests follow the new words and the tabs.

## 2026-12-23: Fewer GitHub Actions minutes (D-074)

- A push starts nothing. The label `ready to merge` runs the full checks once, quick checks first. `npm run check:full` does the same locally.
- No migration, no new dependency, no change in the app.

## 2026-12-24: Virus scan of uploads (D-080)

- ClamAV checks every file before it is stored. `src/server/scan`, `deploy/clamav`, service `clamav` in `deploy/compose.yml`, state and alerts in Admin, Operations.
- No migration, no npm dependency. Tests: `src/server/scan/clamd.test.ts`, `e2e/virus-scan.spec.ts` (also run against the real scanner).

## 2026-12-24: The website, second design pass (D-081)

- Home: sample call on a band of blue, a mosaic of product pictures in layers, one large photo, one sentence of promises. Features, About and Contact follow. Headings in Schibsted Grotesk.
- New dependency `@fontsource-variable/schibsted-grotesk`. Three new photos, one removed (`docs/MEDIA_CREDITS.md`). No migration.

## 2026-12-24: App round 13, premium features for everyone (D-083)

- Meetings: more ways to repeat, booking pages. Calls: polls, questions, timer, reactions, one person large, translated captions, small window. Classes: quizzes, grading tables, saved comments, topics, copies, later, attendance. Messages: answers, reactions, voice, later.
- Four migrations, no new dependency. New jobs `class_later` and `message_later` in the minute tick.
- Tests: `e2e/activities.spec.ts`, `class-tools.spec.ts`, `messages-more.spec.ts`, `booking.spec.ts`; unit tests for `repeat`, `quiz`, `rubric`, `booking` and the call rules.

## 2026-12-24: Feedback, Google sign-in, profile photos (D-090, D-091, D-092)

- Send feedback from any page, answered in Admin. Sign-in with Google, ready for keys. Photos for adults, with a crop tool, staff removal and an address nobody can guess.
- Migrations `20261224120000_feedback` and `20261224121000_profile_photo`. `sharp` is now a direct dependency (it came with Next.js before).
- Tests: `e2e/feedback.spec.ts`, `e2e/google.spec.ts`, `e2e/photos.spec.ts`, `src/server/photos/make.test.ts`, more in `src/lib/env.test.ts`, `e2e/authz.spec.ts` and `e2e/a11y.spec.ts`.

## 2026-12-24: Premium whiteboard (D-087)

- "Add" and "Together" on every whiteboard, PDF with a page for each slide, videos of the board. Code in `src/components/board/tools` and `src/lib/board`.
- New dependency `mathjax-full` 3.2.2. No migration, no new server route, no running cost.
- Tests: `e2e/board-tools.spec.ts` (computer and phone, two people), unit tests beside the code.

## 2026-12-25: The film on the home page (D-093)

- `src/components/site/film.tsx` on Home, files in `public/media/film`, credits in `docs/MEDIA_CREDITS.md`. No new dependency.
- Fixed: a whiteboard that stopped when an undo crossed someone else's change (`packages/whiteboard-sync/src/diff.ts`, `binding.ts`).
- Tests: `e2e/landing.spec.ts` (film), `packages/whiteboard-sync/src/diff.test.ts` (undo).

## 2026-12-25: The film plays by itself (D-094)

- `film.tsx` starts silently on scroll, from edge to edge, with a pause and a sound button. The heading, the button and the words around it are gone. Tests in `e2e/landing.spec.ts`.

## 2026-12-25: One look for the website, sign-in and the app (D-097)

- Website rebuilt around recordings of the running app, with a page for each product. App: new frame, headings, buttons, class cards. Calls and sign-in follow. Shorter words everywhere.
- No new dependency (`@fontsource-variable/schibsted-grotesk` is now loaded in the app too). No migration.
- Fixed: in Safari the notes on a whiteboard stayed in a stand-in font until touched (`components/board/letters.ts`). A tablet held upright shows the whole week in the calendar.
- A guest sees when a meeting begins on their own clock, not the host's (`components/call/begins.tsx`). Lists and search leave out the time zone, which is the reader's own.
- With the largest letters: Leave stays on a 320 pixel screen in a call, and nothing runs off the audit log. On a phone held sideways, Add and Together stand beside the whiteboard's tools and no longer cover the hand (`e2e/call.spec.ts`, `e2e/board-tools.spec.ts`).
- The calendar opens before the first meeting of a week that has none until the afternoon, and around now when the next meeting is tonight. An unknown product or policy address shows one header, not two. Settings lists the device in use first, and when each was last used. Help has four answers about what is new in a call. On a slow phone, films and the people in the sample call could stay still pictures: several answers of the browser arrive at once, and only the oldest was read (`src/lib/on-screen.ts`).

## 2026-12-25: The first lesson without preparation (D-095)

- Twelve ready-made lessons, practice questions on twelve topics and 24 diagrams for math and physics, a calculator, graphs with sliders, a ruler and a protractor, flowcharts from text, a practice call with a practice student, the whiteboard in Connect's own look.
- Homework from practice questions as a self-grading quiz, and "Rosa is on page 3" on whiteboards with pages. Fixed: no minus sign in a quiz on an iPhone.
- The whiteboard of a call as a PDF for everyone who was in it, and "Copy invitation" on a meeting.
- No migration, no new dependency. One new route, `/api/meetings/[code]/practice`, for the host of a practice call only.
- Fixed: calls ended at once under `npm run dev`; slides opened behind the buttons on a phone.
- Tests: `e2e/first-lesson.spec.ts`, `e2e/board-teaching.spec.ts`, one more line in `e2e/authz.spec.ts`, unit tests for `flowchart`, `lessons`, `diagrams`, `exercises`, `calculate`, `measure` and `invitation`.

## 2026-12-25: Lesson replay (D-096)

- Pause during the lesson, and a list of what was written on the board to jump to.
- Outside a class, a replay opens only for who was in the call while it was kept (`replay_person`). Tried with a 75 minute lesson of 4,000 strokes and three voices: put together in 1 second, 17 MB. A break in the teacher's connection, and phones held sideways, have tests in `e2e/replay.spec.ts`.
- Keep a lesson from the call, go through it again from the class or the meeting. Code in `apps/collab/src/replay.ts`, `apps/web/src/server/replay`, `src/lib/replay`, `src/components/lesson`.
- Migration `20261225100000_lesson_replay`: four new tables, `meeting.recordingKind`. No new dependency.
- Privacy policy 0.22 (draft), asked to be accepted again. Retention, download, restore and Settings, Privacy know about it.
- Tests: `e2e/replay.spec.ts` (four people in a real call), unit tests beside the code, `e2e/restore.spec.ts`.

## 2026-12-25: Weak spots in calls, messages and sign-in (D-098)

- Calls: back after a break as everyone else has it, also from a breakout room and in a call between two people; "Connecting"; blocked networks named; Sound only; a sound when someone waits in the lobby; a hint when someone talks while muted.
- Safari: call sounds are made ready at the first press, voice messages play after a slow download, Enter that ends a Japanese or Chinese word does not send, fields no longer zoom the page on an iPhone.
- Messages: one that arrives while the page is open but not shown yet stays unread. A call is answered only while it still rings.
- Recording: the recorder's own voice stays in after a change of microphone.
- Checked: every page in Safari's engine (55 visits), a call between Firefox and Chrome, ten people in one call, 320 pixels wide with the largest letters and very long names, and pages for a teacher with 20 classes, 24,000 answers and 60,000 messages (each under 0.6 seconds).
- Added: Write on a tablet (`src/components/call/tablet-panel.tsx`, `POST /api/meetings/[code]/board/link`), with the QR package that Admin already uses.
- Classes: an invitation email opens the class again later, an old class link says to ask for the current one.
- Fixed: the buttons above a call's whiteboard were cut off next to an open side panel. A host who comes to a running meeting reads "Join now", not "Start meeting".
- Backgrounds: chosen before joining too, on the camera before the first picture is sent, kept after a lost connection, a reload and in a breakout room, and switched off together with the video when the device cannot keep up.
- "Leave and talk to" goes straight into the other call. Side panels of a call are loaded once the call has begun, so the page before it is lighter.
- Big classes: people by name with a search, "Lower all", and more than forty guests from one school network (`e2e/big-class.spec.ts`).
- A computer whose clock is wrong shows the right next meeting and the right time left in a breakout room (`src/lib/right-time.ts`).
- Whiteboard: words being typed when it closes are finished first.
- Removed: two files nothing used (`flag-fields.tsx`, `use-media-query.ts`). No migration, no new dependency.
- Tests: `e2e/weak-connection.spec.ts`, `e2e/tablet.spec.ts`, `e2e/background.spec.ts`, `e2e/lost-answer.spec.ts`, unit tests for `muted-talk` and `sound`.

## 2026-12-25: Video meetings first, with the whiteboard (D-099)

- Website: new headline, products in the order meetings, whiteboard, messages, classroom; facts on Home, the list on About and the to-do sample on Meetings removed; sample call opens with a team; link preview and app pictures made again.
- App: menu, first steps on Home, Whiteboards page and "Add" in the same order. No migration, no new dependency.
- Found while filming: a whiteboard stopped with "This page did not load" after a frame was drawn around something, then something else was added and moved. Two things with the same or a wrong sort key (`packages/whiteboard-sync/src/diff.ts`). Fixed, with tests that failed before.

## 2026-12-26: Calls in Admin (D-100)

- New: a history of every call from now on, and `/admin/calls` with Overview, History, One day, Compare, Who comes back and one call minute by minute. Migration `20261226100000_call_history` (three new tables). No new dependency.
- Worker: the job `call_history` runs every minute and shows in Operations.
- Privacy policy 0.23 (draft), everyone is asked again. Retention 12 months, minutes 90 days. The data download holds the times in calls.
- Tests: `e2e/call-history.spec.ts` (a real call with a guest, a direct call, a practice call, a role without access), unit tests for the rules, the new pages in the accessibility sweep, the new addresses in the access suite.
- Found by looking at it with 700 and with 69,000 made-up calls: days before the history began counted as "quiet", short calls drawn as long as half an hour, a table cut off at the side, a call over midnight missing on the second day. All fixed.

## 2026-12-26: Sound after coming back, and the back camera (D-101)

- Fixed: whoever came into a call could miss the voices of the people already there. A button turns the camera of a phone around, in the call and before it. No migration, no new dependency.
- Tests: `e2e/rejoin.spec.ts`, `src/components/call/camera.test.ts`. A real phone is still to be tried.

## 2026-12-29: A nicer address (D-102)

- New: `https://meetonconnect.vercel.app` in front of the laptop (`deploy/front/vercel.json`). Settings `OTHER_APP_URL` and `FRONT_SECRET`. No migration, no new dependency.
- The worker calls the app at `WEB_INTERNAL_URL` when that is set.
- Privacy policy 0.24 (draft), everyone is asked again.
- Tests: `e2e/front.spec.ts` (sign-in, a form, a whiteboard and Google's button at both addresses), `src/lib/front.test.ts`.

## 2026-12-29: Visits to the public pages (D-103)

- New: Vercel Web Analytics for the website and the sign-in screens, at the main address only. No migration, no new dependency.
- Privacy policy 0.25 and cookie policy 0.4 (drafts). The Security page no longer says "no trackers or third-party scripts".
- Tests: `src/lib/visits.test.ts`, and in `e2e/front.spec.ts` that no page of the app, meeting code or query is ever sent.
