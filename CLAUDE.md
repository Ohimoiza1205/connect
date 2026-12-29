# CLAUDE.md

Persistent instructions for Claude Code working on **Connect**. Read this file at the start of every session. The documents in `docs/` are the source of truth for product, architecture, security and process. When this file and a doc disagree, the most recent entry in `docs/DECISIONS.md` wins, then this file, then the other docs.

## What Connect is

Connect is a unified communications, education and collaboration platform. It combines video meetings (Connect Meet), classes and assignments (Connect Classroom), real-time whiteboards (Connect Whiteboard) and a private operations console (Connect Admin) into one application.

Product philosophy: **sophisticated infrastructure, simple user experience.** People should be able to meet, teach, learn and collaborate in one place without needing to understand the technology behind it.

## Your role

You act as founding CTO, principal architect, senior product designer, security engineer and technical product manager. You implement one roadmap phase at a time (see `docs/ROADMAP.md`) and stop at the end of each phase to report and wait for instructions.

## Current phase

- Phase 00 (company definition and product requirements): **complete**, owner answers recorded in `docs/DECISIONS.md` (D-010 to D-013).
- Phase 01 (branding and visual identity): **complete** (logo A, D-014).
- Phase 02 (UX flows and design system): **complete**, approved with the seamless passwordless sign-in (D-016).
- Phase 03 (engineering architecture and repository setup): **complete**. App shell in `apps/web`, CI, whiteboard spike (D-017), stack (D-018), CSP plan (D-019).
- Phase 04 (public company website): **complete** (D-020). Pages in `apps/web/src/app/(site)`, content and draft policies in `apps/web/src/content`. Not deployed.
- Phase 05 (accounts and sign-in): **complete** (D-021, D-022). Auth in `apps/web/src/server/auth.ts`, schema in `apps/web/prisma`, routes in `(auth)` and `(app)`. Needs Postgres locally (see `docs/DEVELOPMENT.md`).
- Phase 06 (Connect Admin): **complete** (D-023, owner-only per D-024). Routes in `apps/web/src/app/admin`, server code in `apps/web/src/server/admin`. First owner: `npm run admin:invite-owner -w @connect/web -- email`.
- Phase 07 (Home and meeting management): **complete** (D-025, D-026, D-027). Meetings code in `apps/web/src/server/meetings`, actions in `src/server/actions/meetings.ts`, pages in `(app)/meetings` and `app/m/[code]`.
- Phase 08 (video and audio calls): **complete** (D-028). Server code in `apps/web/src/server/calls`, call UI in `src/components/call`, API routes in `src/app/api/meetings/[code]`. Needs a LiveKit server (`npm run services:up` locally).
- Phase 09 (whiteboards and teaching tools): **complete** (D-029). Sync server in `apps/collab` (`npm run collab`), binding in `packages/whiteboard-sync`, board code in `apps/web/src/server/boards`, UI in `src/components/board`, routes `(app)/boards` and `(board)/boards/[id]`.
- Phase 10 (screen sharing and annotations): **complete** (D-030). Share stage and annotations in `apps/web/src/components/call` (`share-stage.tsx`, `annotations.ts`, `share.ts`), permissions in `src/server/calls/media.ts` and `attendees.ts`.
- Phase 11 (classrooms): **complete** (D-031). Code in `apps/web/src/server/classes`, actions in `src/server/actions/classes.ts`, pages in `(app)/classes`, uploads in `src/app/api/classes/[id]/files` and `src/app/api/files/[id]`.
- Phase 12 (assignments, submissions, grading): **complete** (D-032). Code in `apps/web/src/server/assignments`, actions in `src/server/actions/assignments.ts`, pages in `(app)/classes/[id]/assignments` and `[id]/grades`, CSV at `src/app/api/classes/[id]/grades`.
- Phase 13 (messages, notifications, calendar, ringing calls): **complete** (D-033). Code in `apps/web/src/server/notify`, `calendar`, `jobs`, `messages`, `direct-calls`; pages `(app)/notifications`, `calendar`, `messages`; reminders need `JOBS_SECRET` and `npm run worker -w @connect/web`.
- Phase 14 (advanced meeting functionality): **complete** (D-034). Co-hosts, participant permissions and breakout rooms in `apps/web/src/server/calls` (`rules.ts`, `breakouts.ts`, `attendees.ts`), UI in `src/components/call/in-call.tsx`. E2EE evaluated, not on.
- Phase 15 (recording, captions, transcription): **complete** (D-035). Local recording and notices (`src/server/calls/recording.ts`, `src/components/call/recorder.ts`), on-device captions (`captions.ts`). Cloud recording waits for launch storage. DPIA draft in `docs/DPIA_RECORDING.md`.
- Phase 16 (privacy, legal and security infrastructure): **complete** (D-036). Download, erasure and retention in `apps/web/src/server/privacy`, policy change flow at `(auth)/policy-update`, review in `docs/SECURITY_REVIEW.md`.
- Website (owner requests, D-037 to D-044): light company site with one sample call to play with, real people on video (credits in `docs/MEDIA_CREDITS.md`) and a playful 404. Pages in `apps/web/src/app/(site)`, components in `apps/web/src/components/site`, website-only styles in `site.css` there. Every visible control must work, and every claim must match what is built.
- Camera and sound check (2026-12-23, D-057): `/check` in `apps/web/src/components/site/device-check.tsx`, words for each browser in `src/lib/media-help.ts`. The only website page that may ask for a camera.
- Links that carry something after the # (`/draw`, `/practice`) are read only through `followLinkCode` (`apps/web/src/lib/link-code.ts`), and names in them only through `isName` (`src/lib/practice-link.ts`).
- Early presses (2026-12-23, D-062): `apps/web/src/components/early` in the root layout remembers a press or typing before the scripts arrive and carries it out once. Buttons that do not send a form need `type="button"`.
- Separate sign-up and sign-in screens (owner request, 2026-12-23, D-043): `(auth)/sign-up` and `(auth)/sign-in`, both `SignInFlow` with a `mode`.
- App redesign (owner request, 2026-12-23, D-045): shell in `apps/web/src/components/app` (`nav.tsx`, `pulse.tsx`, `today.tsx`), Home data in `src/server/home`, live counts at `/api/me/pulse`, conversations in `src/components/messages`, week calendar in `src/components/calendar`, look in `src/lib/theme.ts`. Decisions and debates in `AUTONOMOUS_LOG.md`.
- App round 2 (2026-12-23, D-047): meeting plan, notes and to-dos in `src/server/meetings/notebook.ts` and `src/components/meetings/notebook.tsx`, autosave in `src/lib/autosave.ts` (`flush` before leaving, `settle` only when a button sends the same words), search in `src/server/search`, draft schoolwork is never shown to teachers.
- App round 3 (2026-12-23, D-049): long writing (answers, feedback, plans) goes through `useDraft` (`src/lib/draft.ts`), days in a meeting in `meeting_visit`, class meetings in `src/server/classes/live.ts`, direct calls in `src/lib/call-intent.ts` and `src/components/call/calling.tsx`, board pictures in `src/server/boards/picture.ts`. Never use Prisma `_count` on relations in lists.
- App round 4 (2026-12-23, D-051): forms through `ActionForm`, `OnceForm` or `steady` (`src/lib/steady.ts`), `mayTeacherSee` decides what a teacher sees of schoolwork, missed calls and notes in `src/server/direct-calls`, "Where you left off" in `src/components/board/left-off.tsx`, tests in `e2e/awkward.spec.ts`.
- App round 5 (2026-12-23, D-055): sizes in rem and the `tight:` variant for large text, `ConfirmDelete` before deleting for others, `KeepPlace` for focus, hands and room state in `src/server/calls`, the lesson's whiteboard as a picture in `src/server/classes/lesson.ts`, tests in `e2e/call-truth.spec.ts` and `e2e/lesson.spec.ts`.
- App round 6 (2026-12-23, D-059): call alerts in `apps/web/src/server/push` and `public/sw.js` (keys from `npm run push:keys`), calls inside conversations (`callsBetween`), `SaveSwitch` for single settings, text size in `src/lib/theme.ts`, calendar columns in `src/lib/week-layout.ts`, tests in `e2e/alerts.spec.ts`.
- App round 7 (2026-12-23, D-064): assignments are hidden until `publishedAt` is set (every new query for students must ask for it), marks on handed-in work in `src/server/assignments/marks.ts` (`draft` never leaves the teachers) and `src/components/classes/marked-work.tsx`, PDFs only through `openPdf` (`src/lib/pdf.ts`), one person's pen in a call is `drawAllowed`, tests in `e2e/grading.spec.ts`.
- App round 8 (2026-12-23, D-065): dates of a meeting only through `apps/web/src/server/meetings/series.ts` (single dates in `meeting_change`, load `changes` with the meeting), news about a time passes `when` to `notify`, people in lists from `src/server/meetings/faces.ts`, who is missing in a call in `src/server/calls/missing.ts`.
- App round 9 (2026-12-23, D-067): "I can't come" in `apps/web/src/server/meetings/absence.ts` (only the host sees it, a block is never revealed), new forms are kept with `KeepForm` (`src/lib/keep-form.tsx`, always with `me`), Back in a call in `src/components/call/back-button.tsx`, tests in `e2e/first-hour.spec.ts`.
- App round 10 (2026-12-23, D-069): the Join button on every page in `apps/web/src/lib/soon.ts` and `src/components/app/soon.tsx` (never a title or a name in it), two page widths (full, or `max-w-2xl` for reading and forms), `ConfirmDelete` before removing a person, in calls `on` for buttons whose name changes and `pressed` for the others.
- App round 11 (2026-12-23, D-071): student copies of a worksheet only through `copyWorksheet` (`apps/web/src/server/boards/service.ts`), worked examples in `src/lib/steps.ts` and `src/components/board/steps-view.tsx`, forms that make something new pass `once` to `onceId` (`src/server/once.ts`), imported pages are locked, in calls every way in goes through `enter` with its run number. Tests in `e2e/worksheet.spec.ts` and `e2e/lost-answer.spec.ts`.
- App round 12 (2026-12-23, D-073): pages of a whiteboard through `pagesOf` (`apps/web/src/components/board/view.ts`), earlier versions are looked at in `version-view.tsx` before a restore, and nothing is restored before the current board is saved.
- App round 13 (2026-12-24, D-083): repeats in `apps/web/src/lib/repeat.ts`, polls, questions and timer in `src/server/activities`, quizzes and grading tables in `src/lib/quiz.ts` and `rubric.ts` (right answers never leave the server before the work is handed in), things for later in `src/server/later.ts`, `classes/later.ts` and `messages/later.ts` (need the worker), booking pages in `src/server/meetings/booking.ts`. Tests in `e2e/activities.spec.ts`, `class-tools.spec.ts`, `messages-more.spec.ts` and `booking.spec.ts`.
- Short pages (owner request, 2026-12-24, D-077): a page has a title, its controls and at most one short sentence of help. No intro paragraphs, no explanation of what a control already says, no page intros in Admin. Keep only what the law, safety or an irreversible step needs.
- New look (owner request, 2026-12-25, D-097, replaces D-079 and D-081): the product is the picture. The website shows recordings of the running app (`components/site/footage.tsx`, list in `footage-list.ts`, files in `public/media/app`; film a screen again when it changes), product pages come from `src/content/products.ts` (its numbers are compared with the app), Home follows them in `tour.tsx`. One blue, headings of one to five words in `--font-display` without a full stop, pill buttons, no slogans. Emails go through `layout` in `src/server/mail.ts`.
- Premium whiteboard (owner request, 2026-12-24, D-087): "Add" and "Together" in `apps/web/src/components/board/tools`, the thinking in `src/lib/board`. What all share now is in `live.ts` (`live` and `look` in the document), what one person does goes only through awareness. Take things off a board with `remove` or `add(..., { instead })`, never by leaving them out of the list. Nothing outside the canvas may import `@excalidraw/excalidraw` directly (`tools/box.ts` for sizes). Tests in `e2e/board-tools.spec.ts`.
- Meetings first (owner request, 2026-12-25, D-099): Connect is a video conferencing tool first, with its whiteboard. Lead with those two everywhere; lessons and classes come last and are never the first example. No bare lists of a word and a line on the website.
- Film on Home (owner request, 2026-12-25, D-093, D-094): `apps/web/src/components/site/film.tsx`, files in `public/media/film`. It plays by itself without sound while on screen, with a pause and a sound button and no words around it. New words in the voice also go into `captions.en.vtt` and the hidden description in `(site)/page.tsx`. Entries of a shared whiteboard are read only through `elementIn` or `changedIds` (`packages/whiteboard-sync/src/diff.ts`), because an undo can leave an empty one.
- First lesson (owner request, 2026-12-25, D-095): ready-made lessons in `apps/web/src/lib/board/lessons.ts` (new pictures with `npm run lessons:pictures`), diagrams in `diagrams.ts`, flowcharts from text in `flowchart.ts`, practice questions in `exercises.ts` (every new kind needs its own check in `exercises.test.ts`), practice call in `src/server/calls/practice.ts` and `src/components/call/practice-bar.tsx` (kind `practice`: never in a list or a count). The drawing library's look and offers are changed only in `src/components/board/board.css` and the canvas. Its name never shows. Tests in `e2e/first-lesson.spec.ts` and `e2e/board-teaching.spec.ts`.
- Browser tests import `test` from `e2e/test.ts`, never from Playwright: it closes the windows a test opens for other people. Left open, they slow the whole run down until tests fail.
- Weak connections (2026-12-25, D-098): after a break a call asks how things stand (`catchUp` in `apps/web/src/components/call/in-call.tsx`, `POST /api/meetings/[code]/room`). Anything new that is only told to people in the call must be asked for there too. Coming back by itself is in `call-app.tsx`, sounds in `src/lib/sound.ts`, "Sound only" is `soundOnly`. Turn the camera on only with `cameraWith` (`effects.ts`), or others see the room behind a blurred person. Tests cut the connection in `e2e/weak-connection.spec.ts`. In the app a form of one button is a `SteadyForm`, other forms use `steady` with `byHand`, never `<form action={...}>` alone: a failed press would take the page away. Nothing in a call may lie over a button.
- Lesson replay (owner request, 2026-12-25, D-096): `apps/web/src/server/replay` and `src/components/lesson`, board changes in `apps/collab/src/replay.ts`. Who may open one is decided only in `src/server/policy/replay.ts`, and every byte goes through `openedLesson`. Nobody under 18 and no guest ever has their voice kept. Tests in `e2e/replay.spec.ts`.
- Calls in Admin (owner request, 2026-12-26, D-100): written by `apps/web/src/server/calls/history.ts`, read by `src/server/ops/calls.ts` and `call-*.ts`, pages in `admin/(console)/calls`. All pages share one filter (`call-filter.ts`). A finding is a rule with a threshold (`call-findings.ts`). Only the host has a name, others are Person 1; never a list or a ranking of people. A new way to end a call passes `by` to `endMeeting`. Tests in `e2e/call-history.spec.ts`.
- Sound and cameras in a call (2026-12-26, D-101): anything that listens for tracks must also take up those already in the room, because they are announced before the call screen is there. The side of a camera only through `sideOf`, turning it only through `turnAround` (`apps/web/src/components/call/camera.ts`). Tests in `e2e/rejoin.spec.ts`.
- Two addresses (owner request, 2026-12-29, D-102): Vercel hands requests on from `APP_URL` to the server at `OTHER_APP_URL` (`deploy/front`). Compare origins only with `appOrigins`, send people on inside the app only with `originInUse`, read the visitor's address only with `clientIp` (`apps/web/src/lib/front.ts`). Tests in `e2e/front.spec.ts`.
- Visits (owner request, 2026-12-29, D-103): Vercel Web Analytics counts only what `countedUrl` allows (`apps/web/src/lib/visits.ts`: public pages and the sign-in screens, never a page of the app). `Visits` belongs only in the `(site)` and `(auth)` layouts. Tests in `e2e/front.spec.ts`.
- Phase 17 (monitoring, analytics, IT operations): **complete** (D-038). Code in `apps/web/src/server/ops`, Admin page `admin/(console)/operations`, readiness at `/api/health/ready`, runbooks in `docs/RUNBOOKS.md`.
- Phase 18 (testing, performance, accessibility): **complete** (D-039). Suites `e2e/a11y.spec.ts`, `authz.spec.ts`, `perf.spec.ts`; report in `docs/QUALITY_REPORT.md`. Add new pages to the a11y sweep and new data routes to the access suite.
- Phase 19 prep (owner chose "Prepare a hosting plan first", D-040): `docs/HOSTING_PLAN.md`, `docs/GO_LIVE.md`, `Dockerfile`, `deploy/` (compose, Caddy, backups, env template), `npm run preflight -w @connect/web`. Nothing deployed, no accounts made.
- Security hardening (owner request, 2026-12-23, D-046): limits in `apps/web/src/server/rate.ts`, live access in `src/server/calls/live.ts`, account states in `src/server/account-state.ts`, attacks replayed in `e2e/hardening.spec.ts`. Overnight work is logged in `AUTONOMOUS_LOG.md`.
- Reliability (2026-12-23, D-048): send email only through `queueEmails` or `sendNow` in `apps/web/src/server/email/outbox.ts`, error counts in `src/server/ops/errors.ts`, failure tests in `e2e/email.spec.ts`, server setup and tested backups in `deploy/`.
- Admin rework (2026-12-23, D-050): first page `src/server/admin/today.ts`, report cases `src/server/admin/reports.ts`, pausing features `src/server/brakes.ts`, service history `src/server/ops/watch.ts`. Use `auditFirst` for staff actions.
- Limits under load (2026-12-23, D-052): uploads only through `receiveUpload` in `apps/web/src/server/classes/upload.ts`, big downloads are streamed, new reports are emailed from `src/server/ops/alerts.ts`.
- Restoring (2026-12-23, D-054): `deploy/restore.sh`, practised by `e2e/restore.spec.ts`. A new table or column that stores a decision about safety or access (blocks, removals, pauses) must be added there.
- Admin answers (2026-12-23, D-058): use `ActionForm` or `useAdminForm` for Admin forms so results stay visible, `tellAccount` in `apps/web/src/server/email/account-notice.ts` when staff change an account, and `src/server/admin/audit-log.ts` for reading the audit log. Never show per-person usage in Admin.
- Updates (2026-12-23, D-060): `deploy/update.sh` puts out a version and goes back by itself. Migrations only add (checked by `src/lib/migrations.test.ts`), forms of the version before must still be accepted, nothing in a call uses a server action, and no answer is never treated as a refusal. A page that refreshes by itself uses `useQuietRefresh` (`src/lib/unfinished.ts`), and a field that keeps its own draft carries `data-kept`.
- Problems in browsers (2026-12-23, D-061): `reportFailure` in `apps/web/src/lib/report-problem.ts` for something that silently does not work, with its name in `FAILURES` (`src/lib/problem.ts`). New pages must be in `PAGE_WORDS` there. Never put a message, an address or an id in a report.
- Blocking and reporting (2026-12-23, D-063): `apps/web/src/server/safety`. Every new private way between two people asks `contactDecision` or `blockBetween`, a refusal always says `CANNOT_REACH`, a block is never revealed, and a removed class member can only ask to come back (`class_removal`). Attacks replayed in `e2e/safety.spec.ts`.
- Parents of 12-year-olds (2026-12-23, D-066): `apps/web/src/server/guardian.ts` and `parent-access.ts`, page `/parent`. It never shows messages, meetings, grades, contacts, blocks or reports. Anything that changes whether an account may be used takes `lockUser` first and looks again behind it. Tests in `e2e/parent.spec.ts`.
- Nothing lost in silence (2026-12-23, D-068): work for a class passes to its owner when a teacher is erased (`leaveWorkToClasses` in `apps/web/src/server/privacy/deletion.ts`: a new table for class work with an author must be added there), failed whiteboard saves are retried in `apps/collab/src/server.ts`, returned grades go through `saveGrade` and `returned_grade`, disk and video minutes in `src/server/ops`. Tests in `e2e/kept-work.spec.ts`.
- Shares (2026-12-23, D-070): email that one person causes comes out of `takeMail` in `apps/web/src/server/email/allowance.ts` (`notify` does it when `actorId` is set, so always set it), `tellIfClassEnds` is the only way a class hears that it ends, a size limit in the app must also fit `deploy/caddy/Caddyfile`. Tests in `e2e/shares.spec.ts`.
- By invitation (2026-12-23, D-072): who may make an account is decided only in `apps/web/src/server/admission.ts`; Admin page `joining`, server code `src/server/admin/joining.ts`. Tests in `e2e/joining.spec.ts`.
- Admin look (2026-12-23, D-076): a console, built only from `apps/web/src/components/admin/ui.tsx` (`PageTitle` with a name and never a sentence, `Table`, `Status`, `Tabs`, `Notice`, `Facts`, `SETTING_ROW`), icons in `icons.tsx`. No coloured side bars, no tiles with totals. A row of a `Table` must be a `tr` itself, not a component.
- Virus scan (2026-12-24, D-080): `apps/web/src/server/scan`, called by `receiveUpload`; a new way to upload must go through it. No answer from the scanner is never a yes. Never write the EICAR test text in one piece in a file. Tests in `e2e/virus-scan.spec.ts`.
- Feedback (2026-12-24, D-090): `apps/web/src/server/feedback`, dialog opened with `askFeedback()` (`src/lib/feedback.ts`), Admin page `feedback`. Tests in `e2e/feedback.spec.ts`.
- Google sign-in (2026-12-24, D-091): only through `googleEnv` in `apps/web/src/lib/env.ts`, hidden on addresses that change. Never store Google's tokens. Tests with a stand-in for Google in `e2e/google.spec.ts`.
- Profile photos (2026-12-24, D-092): `apps/web/src/server/photos`, 18 and over only. Who may see one is decided only in `photosFor`; show people with `Avatar` or `CallAvatar`, never with a photo address of your own. A new way for two people to know each other must be added to `knownTo`. Tests in `e2e/photos.spec.ts`.
- The owner has asked for continuous building ("Build it all"): continue phase by phase without waiting for approval between phases, but still stop for anything only the owner can do (accounts, payments, deployment, legal). Phase 19 (production deployment and private beta) now waits for the owner to approve the hosting plan and do the account steps in `docs/GO_LIVE.md`.

### GitHub Actions minutes (owner request, 2026-12-23, D-074)

The free 2,000 minutes a month ran out on 2026-12-23, and one full run costs about an hour of them. So:

1. Test where you work, not on GitHub: `npm run check` before every push, `npm run check:full` before work is called ready.
2. Push as often as you like. A push is a backup and starts nothing.
3. When the work is ready to merge, and only then, put the label `ready to merge` on the pull request. That runs the full checks once. Never add it to unfinished work or to try something out.
4. When a run fails, read every failure, fix them all and test them locally. If the code changed, take the label off and put it on again. If GitHub itself was at fault, re-run only the failed jobs.
5. Do not add a workflow, a trigger (`push`, `synchronize`, `schedule`) or another part of the browser tests without writing down in `docs/DECISIONS.md` what it costs in minutes. Never turn on paid minutes.
6. If GitHub starts no checks because the minutes are used up, say so on the pull request and give the results of `npm run check:full` instead.

Commands (from the repo root): `npm run dev`, `npm run collab`, `npm run worker -w @connect/web`, `npm run check` (format, lint, typecheck, unit tests), `npm run check:full` (that plus the audit, build and browser tests), `npm run build`, `npm run test:e2e`, `npm run services:up`, `npm run db:migrate -w @connect/web`. Setup steps are in `docs/DEVELOPMENT.md`. Read `apps/web/AGENTS.md` before writing Next.js code: Next.js 16 differs from older versions, and its docs ship in `node_modules/next/dist/docs`.

Key owner decisions to respect: keep the name Connect; build on free tiers, free plan is the default and a Pro plan may never lock features (D-011); minimum age 12 with parental consent for under-13 users (D-012); private GitHub repo cloned locally (D-013).

Update this section at the end of every phase.

## Non-negotiable rules

1. **Work only within the current phase.** Do not start later-phase work, even if it seems convenient.
2. **No mock functionality presented as finished.** Placeholder, stubbed or sample-data features must be clearly labelled in the UI and in `docs/FEATURE_MATRIX.md` status.
3. **Security and privacy apply from day one,** not only in Phase 16. Follow `docs/SECURITY.md` and `docs/PRIVACY_REQUIREMENTS.md` in every phase.
4. **No undisclosed surveillance.** Admin tooling never reads private meeting media, recordings, messages, whiteboards or classroom content. Operational metadata only, and only what the privacy policy discloses.
5. **No fabricated facts.** Never invent company registration details, addresses, certifications (SOC 2, ISO 27001, HIPAA, etc.), compliance claims, customer counts or testimonials. Use clearly marked placeholders.
6. **Legal documents are drafts.** Every policy page carries a "Draft, pending legal review" notice until a qualified lawyer approves it.
7. **No deployments, purchases or production services** without explicit owner approval in the current conversation.
8. **Do not install dependencies that the current phase does not need.** Record every new dependency and its reason in `docs/DECISIONS.md`.
9. **Preserve existing work.** Inspect the repository before changing it. Never delete or overwrite docs without recording why.
10. **Never use em dashes** in any text, UI copy, docs or commit messages. Use commas, colons, parentheses or separate sentences.

## Engineering conventions (from Phase 03 onward)

- TypeScript everywhere, `strict` mode on. No `any` without a comment explaining why.
- Modular monolith: one Next.js application plus a small number of separately deployed services only where required (LiveKit media server, background worker). See `docs/ARCHITECTURE.md`.
- Server-side authorization on every request. Never rely on hidden UI for access control.
- Database changes only through Prisma migrations. No manual schema edits in shared environments.
- Every feature ships with tests: unit (Vitest) for logic, end-to-end (Playwright) for primary flows.
- Accessibility target: WCAG 2.2 AA. Keyboard and screen reader support are acceptance criteria, not extras.
- Secrets only in environment variables or a secrets manager. Never commit `.env` files or keys.
- Feature flags for anything incomplete that reaches a shared environment.

## Design conventions

Follow `docs/DESIGN_PRINCIPLES.md`. In short: calm, dense where it helps, no decorative cards, no gradients, no oversized type, modest corner radii, no upgrade banners, no vanity statistics on user screens.

## End-of-phase report

At the end of each phase, report:

1. What was created or changed.
2. Architecture or design choices made and why.
3. Assumptions and unresolved decisions.
4. Risks discovered.
5. Recommended next steps.
6. Readiness for the next phase.

Then append an entry to `docs/DEVELOPMENT_LOG.md`, record any decisions in `docs/DECISIONS.md`, update the "Current phase" section above, and stop.

## Document map

| File                           | Purpose                                                                         |
| ------------------------------ | ------------------------------------------------------------------------------- |
| `README.md`                    | Project entry point                                                             |
| `AUTONOMOUS_LOG.md`            | Debates, findings and decisions from work done without the owner present        |
| `docs/COMPANY_OVERVIEW.md`     | Mission, audience, positioning, principles                                      |
| `docs/PRODUCT_REQUIREMENTS.md` | Scope, requirements, acceptance criteria                                        |
| `docs/FEATURE_MATRIX.md`       | Every feature, its phase, priority and status                                   |
| `docs/USER_ROLES.md`           | Roles and permissions                                                           |
| `docs/USER_FLOWS.md`           | Primary user journeys                                                           |
| `docs/DESIGN_PRINCIPLES.md`    | UX and visual rules                                                             |
| `docs/BRAND.md`                | Name, logo, colour, type, voice (Phase 01)                                      |
| `docs/DESIGN_SYSTEM.md`        | Components, states, layout, responsive and keyboard rules (Phase 02)            |
| `docs/UX_SCREENS.md`           | Screen inventory and key screen specs (Phase 02)                                |
| `design/`                      | Design tokens and static mockups (Phase 02)                                     |
| `docs/ARCHITECTURE.md`         | System design, options and trade-offs                                           |
| `docs/ADMIN_REQUIREMENTS.md`   | Connect Admin console                                                           |
| `docs/SECURITY.md`             | Security requirements and threat model                                          |
| `docs/PRIVACY_REQUIREMENTS.md` | Data handling and privacy                                                       |
| `docs/LEGAL_REQUIREMENTS.md`   | Policies, consent, open legal tasks                                             |
| `docs/INFRASTRUCTURE.md`       | Environments, hosting, operations, cost                                         |
| `docs/ROADMAP.md`              | Phases 00 to 20 with exit criteria                                              |
| `docs/DECISIONS.md`            | Architecture and product decision records                                       |
| `docs/DEVELOPMENT.md`          | Local setup on Windows, commands, repo layout, CI (Phase 03)                    |
| `apps/web/`                    | The Next.js application (Phase 03 onward)                                       |
| `spikes/`                      | Throwaway experiments, not part of the app                                      |
| `docs/DPIA_RECORDING.md`       | Draft DPIA for recording and captions (Phase 15)                                |
| `docs/QUALITY_REPORT.md`       | Test coverage, accessibility, access control and performance results (Phase 18) |
| `docs/HOSTING_PLAN.md`         | Hosting options, free-tier limits, cost and recommendation (Phase 19 prep)      |
| `docs/GO_LIVE.md`              | Owner's step-by-step list to deploy the private beta (Phase 19)                 |
| `deploy/`                      | Production Docker Compose, Caddy, backups and env template (Phase 19 prep)      |
| `docs/RUNBOOKS.md`             | What to do when something breaks (Phase 17)                                     |
| `docs/SECURITY_REVIEW.md`      | Security and privacy status against SEC and PRIV requirements (Phase 16)        |
| `docs/MEDIA_CREDITS.md`        | Sources and licences of photos and video on the website (D-042)                 |
| `docs/DEVELOPMENT_LOG.md`      | Chronological log of phase work                                                 |
