# Roadmap

> Status: draft for owner review (Phase 00). Each phase may take several prompts. Claude Code stops at the end of each phase, reports, and waits for instructions. Security, privacy and accessibility requirements apply in every phase.

## Milestones

- **M1 Foundations** (Phases 00 to 03): company, brand, design system, repository.
- **M2 Accounts and operations** (04 to 06): website, auth, admin.
- **M3 Core collaboration** (07 to 10): dashboard, meetings, whiteboards, screen sharing. **First usable product: private alpha for the owner and a few testers after Phase 10.**
- **M4 Education** (11 to 13): classrooms, assignments, communication.
- **M5 Depth and trust** (14 to 18): advanced meetings, recording, privacy and legal, operations, quality.
- **M6 Launch** (19 to 20): production, private beta, public launch readiness.

## Phases

| Phase | Deliverable | Key outputs | Exit criteria |
| --- | --- | --- | --- |
| 00 | Company definition and product requirements | All docs in this folder | Owner reviews and answers open decisions in `DECISIONS.md` |
| 01 | Branding and visual identity | Name check summary, logo options, colour palette with contrast checks, typography, voice and tone | Owner approves identity; name risk understood |
| 02 | UX flows and design system | Screen designs for primary flows (F1 to F17), component library spec, tokens, states, responsive rules | Owner approves key screens; accessibility review of designs |
| 03 | Engineering architecture and repository | Repo, monorepo layout, Next.js app shell, Docker Compose local stack, CI pipeline, lint and test setup, policy module skeleton, ADRs, whiteboard spike result | CI green; local stack runs; stack decisions recorded |
| 04 | Public company website | All website pages, draft policies with "pending review" notice, status page skeleton, security.txt | Pages pass accessibility checks; no fabricated claims |
| 05 | Authentication and accounts | Signup, sign-in, Google, verification, reset, profile, sessions, deletion request, consent records, age gate | Auth tests pass; security checklist for auth complete |
| 06 | Admin console and signup tracking | Staff auth with MFA, RBAC, overview, user directory, signup analytics, registration notifications, audit log, feature flags, account actions | Admin route content-access test passes; audit coverage verified |
| 07 | User dashboard and meeting management | Home, navigation, meeting scheduling, invitations, meetings list, basic files | Flows F3 (UI part), F5 work end to end |
| 08 | Real-time video and audio | LiveKit integration, pre-join, in-call UI, views, waiting room, basic host controls, meeting chat, guest access | 10-person test call stable; join under 3 s; keyboard operable |
| 09 | Whiteboards and teaching tools | Standalone and in-meeting boards, Yjs sync, stylus, autosave, versions, export, PDF import | Stylus test matrix passes; sync latency target met |
| 10 | Screen sharing and annotations | Screen, window, tab, audio share, share permissions, annotations (if feasible) | Works on supported browsers |
| 11 | Classroom management | Classes, invites, codes, roles, stream, materials, class meetings | Permission matrix tests pass |
| 12 | Assignments, submissions, grading | Assignments, submissions, late handling, grading, feedback, gradebook | Flow F11 end to end |
| 13 | Chat, notifications, calendar | DMs, attachments, report and block, in-app and email notifications, preferences, calendar, reminders | Notification preferences honoured |
| 14 | Advanced meeting functionality | Co-hosts, permissions, breakout rooms, noise suppression, backgrounds, E2EE evaluation | Load test results documented |
| 15 | Recording, captions, transcription | Local and cloud recording, consent, playback, captions, transcripts (opt-in) | Recording consent verified; DPIA done |
| 16 | Privacy, legal, security infrastructure | Data export, deletion automation, retention jobs, policy change flow, security review | Privacy requirements PRIV-01 to PRIV-16 checked |
| 17 | Monitoring, analytics, IT operations | Observability stack, dashboards, alerts, cost management, storage, reports, status page live | Alerts tested; runbooks written |
| 18 | Testing, performance, accessibility | Full e2e coverage of flows, load tests, WCAG audit, penetration test (recommended external) | No open critical issues |
| 19 | Production deployment and private beta | Production infra (approved by owner), backups, domain, invite-only beta | Owner go decision; legal review of policies complete |
| 20 | Feedback, improvements, launch readiness | Fixes from beta, launch checklist | Launch criteria met |

## Recommended implementation sequence and reasoning

1. **Identity and design before code (01, 02)** so that the UI is built once, in the right style.
2. **Repository and CI (03)** with security tooling and the whiteboard spike, because the whiteboard decision affects Phase 09 scope.
3. **Website then auth (04, 05)** because policies must exist before real signups, and auth is the base of everything.
4. **Admin early (06)** so signups are tracked from the first real user and audit logging exists before sensitive features.
5. **Meetings before classrooms (07 to 10)** because classrooms reuse meetings, whiteboards and files.
6. **Education features (11 to 13)** on top of proven collaboration primitives.
7. **Hardening (14 to 18)**, but with security and accessibility built in from Phase 03, not deferred.

### Suggested adjustment (for owner decision)

Consider pulling a **thin vertical slice** forward: after Phase 05, build a minimal meeting (join, audio, video, leave) before the full dashboard. This validates the riskiest technology (WebRTC, networks, LiveKit costs) months earlier. See D-OPEN-10.
