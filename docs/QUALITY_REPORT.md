# Quality report (Phase 18)

> Status: engineering report, 2026-12-21. Measured on a local production build in a 4-core cloud container, not on real hosting. Not a certification or an external audit.

## 1. Test suite

| Kind | Count | Where |
| --- | --- | --- |
| Unit tests (Vitest) | 357 (339 web, 11 sync server, 7 whiteboard binding) | `*.test.ts` next to the code |
| End-to-end tests (Playwright) | 70 tests, run in a desktop and a phone browser | `apps/web/e2e` |
| Real video calls | LiveKit server in CI and locally | `call`, `share`, `controls`, `recording`, `board`, `operations` specs |

CI runs everything once when a pull request is ready to merge, plus a dependency audit and a secret scan (D-074). Until then the tests run locally.

## 2. User flows and their tests

| Flow (USER_FLOWS.md) | Tests |
| --- | --- |
| F1 Sign up and sign in | `accounts.spec.ts` (code sign-up, returning person, wrong code, paste, under 12, age 12 with parent) |
| F2 Sign-in extras | `accounts.spec.ts`: return to the page asked for (new in Phase 18), repeated wrong codes stopped (new). Passkeys and user MFA are not built (ACC-07). |
| F3 Instant meeting | `call.spec.ts`, `meetings.spec.ts` |
| F4 Join a meeting | `meetings.spec.ts` (invitee, uninvited, guest, passcode), `call.spec.ts` (lobby) |
| F5 Schedule a meeting | `meetings.spec.ts` (invites, .ics, edit, cancel) |
| F6 In-meeting | `call.spec.ts`, `controls.spec.ts`, `share.spec.ts`, `recording.spec.ts` |
| F7 Whiteboard in a meeting | `board.spec.ts`, `classes.spec.ts` |
| F8 Standalone whiteboard | `board.spec.ts` |
| F9, F10 Classes | `classes.spec.ts` |
| F11 Assignments | `assignments.spec.ts` |
| F12 Calendar | `messages.spec.ts`, `meetings.spec.ts` |
| F13 Settings, download, deletion | `accounts.spec.ts`, `privacy.spec.ts` |
| F14 Policy change | `privacy.spec.ts` |
| F15 Report abuse | `messages.spec.ts` |
| F16 Owner monitors sign-ups | `admin.spec.ts`, `operations.spec.ts` |
| F17 Admin suspends an account | `admin.spec.ts` |

## 3. Accessibility (WCAG 2.2 AA)

- `a11y.spec.ts` opens every app page (about 30, as a teacher and as a student), every Admin page (12), the meeting join screen, a whiteboard and the signed-out pages, in light and dark mode, on desktop and phone. Each page passes axe (WCAG 2.0, 2.1 and 2.2 A and AA rules), has exactly one main heading, does not scroll sideways, and its first Tab stop is "Skip to content" (full-screen board and call pages excepted).
- Found and fixed: on phones, class pages scrolled sideways by 9 pixels (the class tabs were too wide).
- The website pages are checked in `website.spec.ts` and `landing.spec.ts`.
- Automated checks find roughly a third to a half of real problems. Still needed before launch: a manual pass with a screen reader (NVDA on Windows, VoiceOver on iPhone) through sign-up, joining a call and handing in work, ideally with disabled users. That is listed for the owner.

## 4. Access control

`authz.spec.ts` sets up a teacher's class, assignment, scheduled meeting, private board and a student's message with a file, then checks that a signed-in stranger gets nothing from 8 pages and 15 API routes, a student cannot reach the teacher's grades export, settings, assignment editing, private board or host controls, and a signed-out visitor is sent to sign-in. Every POST carries the app's own Origin, so refusals come from the access checks, not the cross-site check. All pass. Earlier specs also cover board sharing, class roles and meeting roles.

## 5. Performance

Page weight on a first visit (compressed JavaScript, budgets enforced by `perf.spec.ts`):

| Page | JavaScript | Budget | Largest paint (local) |
| --- | --- | --- | --- |
| Home, Meetings, Classes, Boards | 157 to 160 KB | 200 KB | 120 to 170 ms |
| Sign in | 173 KB | 200 KB | 150 ms |
| Website home | 166 KB | 220 KB | 240 ms |
| Meeting join screen | 384 KB (adds the video client) | 450 KB | 280 ms |
| Whiteboard | 574 KB (adds the drawing library) | 700 KB | 820 ms |

Local timings have no network delay. Real numbers need a Lighthouse run against staging on a mid-range phone and a slow connection (owner task with hosting).

HTTP load (`scripts/load-http.mjs`, one app process, 50 requests at a time for 20 seconds, load generator on the same 4 cores): about 270 requests per second in total across `/api/health`, `/api/health/ready` and `/sign-in`, p95 under 400 ms, no errors. Found and fixed: the public readiness check ran every service check on every request; it now reuses results for 5 seconds, which tripled throughput and stops it being used to flood LiveKit or the sync server.

Video: 10 people joined one call with cameras on, each in under 2 seconds (`LOAD_TEST=1`, `load.spec.ts`). Capacity on real hosting depends on the LiveKit plan (D-028).

## 6. Security testing

- Automated: access-control suite above, rate limits and code lockout (SEC-03, SEC-07), CSP nonce test, admin content boundary test, dependency audit and secret scan in CI.
- Recommended before public launch: an external penetration test of staging (roadmap exit criterion). This needs the owner to choose and pay a tester, or to use a free programme for open source if the code is opened (D-OPEN-07).

## 7. Open items

| Item | Severity | Owner |
| --- | --- | --- |
| Manual screen reader and keyboard pass with real users | High before launch | Owner (with testers) |
| Lighthouse on staging, real network and phone | Medium | Owner task with hosting |
| External penetration test | High before public launch | Owner |
| Malware scanning for uploads (SEC-32) | High before public sign-ups | Owner task with hosting |
| User MFA and passkeys (ACC-07) | Medium | Later phase |

No open critical issues found by the automated checks.
