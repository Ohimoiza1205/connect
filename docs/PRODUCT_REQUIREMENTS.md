# Product requirements

> Status: draft for owner review (Phase 00). Requirement IDs are stable and referenced by `FEATURE_MATRIX.md` and `ROADMAP.md`.

## 1. Scope

### In scope for the platform

- Public company website with legal and help pages.
- User accounts: registration, sign-in, Google sign-in, verification, recovery, profiles, settings, deletion.
- Connect Meet: instant and scheduled meetings, audio and video, screen sharing, chat, host controls, recording, captions.
- Connect Whiteboard: standalone and in-meeting collaborative whiteboards with persistence and export.
- Connect Classroom: classes, membership, announcements, materials, assignments, submissions, grading.
- Shared services: files, calendar, notifications, search.
- Connect Admin: private operations console.

### Explicitly out of scope (for now)

- Native mobile and desktop apps (the web app must be responsive and work on mobile browsers; native apps are a later decision).
- Phone dial-in (PSTN).
- Self-service accounts for under-13 users without parental involvement (minimum age is 12, with parent consent, see D-012).
- End-to-end encryption for group media (evaluated later, see `SECURITY.md`).
- Integration with external school information systems (SIS, LTI).
- Payments and billing.
- Public marketplace, plugins, third-party apps.
- Live streaming to external platforms.
- AI features (summaries, tutoring). May be considered later with explicit privacy review.

## 2. System boundaries

| Inside Connect | Outside Connect (third party or owner tasks) |
| --- | --- |
| Web application, APIs, database, background jobs | Email delivery provider |
| Media signalling and SFU (LiveKit, self-hosted or managed) | TURN relay capacity if using managed service |
| Whiteboard sync server | Google OAuth identity |
| Admin console | DNS, domain registrar, CDN |
| Policy and consent records | Legal review, incorporation, trademarks |
| Observability stack | Cloud provider hardware |

## 3. Users

See `USER_ROLES.md`. Primary personas:

- **Ada, the tutor.** Teaches maths to small groups online. Needs a whiteboard that works with a stylus, homework she can mark, and no 40-minute limit.
- **Sam, the student.** Joins classes from a phone or school laptop. Needs one link, one list of what is due, and a simple way to submit.
- **The Okafor family.** Calls relatives abroad weekly. Needs to click a link and talk, nothing else.
- **The owner.** Runs the platform. Needs to know who signed up, whether systems are healthy and what it costs, without reading anyone's private content.

## 4. Functional requirements

Priority key: **P0** required for private beta, **P1** required for public launch, **P2** after launch.

### 4.1 Accounts (ACC)

| ID | Requirement | Priority |
| --- | --- | --- |
| ACC-01 | One entry for sign-in and sign-up: Google, or email plus a 6-digit code (no password required). New accounts add name and date of birth on one screen (D-016) | P0 |
| ACC-02 | Sign in with Google | P0 |
| ACC-03 | Email is verified by the sign-in code itself; Google accounts must have a verified email | P0 |
| ACC-04 | Optional password (added in Settings), checked against breached-password lists; reset by single-use, time-limited link | P1 |
| ACC-05 | Profile: display name, avatar, time zone, language | P0 |
| ACC-06 | Session list with sign-out of individual or all sessions | P0 |
| ACC-07 | Optional user MFA (TOTP, later passkeys) | P1 |
| ACC-08 | Account deletion with grace period and confirmation | P0 |
| ACC-09 | Data export (download my data) | P1 |
| ACC-10 | Record Terms and Privacy Policy version accepted at signup, with timestamp | P0 |
| ACC-11 | Age gate at registration: minimum age 12; under-13 accounts require parent or guardian consent (D-012) | P0 |
| ACC-12 | Parent or guardian consent and supervision flow; high-privacy defaults for users under 18 | P0 before any under-13 user |

Acceptance criteria (examples):
- Given a person enters their email, then a 6-digit code arrives within 60 seconds, expires after 10 minutes, works once, and is locked after 5 wrong tries.
- Given all 6 digits are entered (typed or pasted), then the code is checked automatically without pressing a button.
- Given a returning user enters a correct code, then they reach Home with no further questions.
- Given a user deletes their account, then they can cancel during the grace period, and after it all personal data is deleted or anonymised per the retention schedule.

### 4.2 Meetings (MEET)

| ID | Requirement | Priority |
| --- | --- | --- |
| MEET-01 | Start an instant meeting in one action from Home | P0 |
| MEET-02 | Join by link or code; pre-join screen with camera, mic and speaker test | P0 |
| MEET-03 | Schedule a meeting with title, time, duration, time zone, invitees | P0 |
| MEET-04 | Recurring meetings (daily, weekly, custom) | P1 |
| MEET-05 | Email invitations with calendar file (.ics) | P0 |
| MEET-06 | Meeting history: past meetings, participants, duration (for host) | P1 |
| MEET-07 | Secure guest access for invited participants without accounts (host approval) | P1 |
| MEET-08 | No artificial time limits on meetings; documented maximum participants | P0 |

### 4.3 Audio and video (AV)

| ID | Requirement | Priority |
| --- | --- | --- |
| AV-01 | HD video with adaptive quality (simulcast) | P0 |
| AV-02 | Device selection and switching during a call | P0 |
| AV-03 | Noise suppression | P1 |
| AV-04 | Background blur and replacement (processed on device) | P1 |
| AV-05 | Gallery and speaker views; pin and spotlight | P0 |
| AV-06 | Connection quality indicator and reconnection handling | P0 |
| AV-07 | Mute, camera off, raise hand, reactions | P0 |

### 4.4 Screen sharing (SHARE)

| ID | Requirement | Priority |
| --- | --- | --- |
| SHARE-01 | Share screen, window or browser tab | P0 |
| SHARE-02 | Share tab audio where the browser supports it | P1 |
| SHARE-03 | Annotations over shared screen | P2 |
| SHARE-04 | Host can restrict who may share | P0 |

### 4.5 Whiteboards (WB)

| ID | Requirement | Priority |
| --- | --- | --- |
| WB-01 | Pen, highlighter, eraser, shapes, text, selection, undo and redo | P0 |
| WB-02 | Stylus support with pressure where available; palm rejection guidance | P0 |
| WB-03 | Real-time collaboration with presence cursors | P0 |
| WB-04 | Autosave and version restore | P0 |
| WB-05 | Open a whiteboard inside a meeting for all participants | P0 |
| WB-06 | Import PDF and images to annotate | P1 |
| WB-07 | Export to PNG, SVG and PDF | P1 |
| WB-08 | Permissions: view, edit, presenter-only | P0 |
| WB-09 | Multiple pages per board | P1 |

### 4.6 Classrooms (CLS)

| ID | Requirement | Priority |
| --- | --- | --- |
| CLS-01 | Create a class with name, section, description | P0 |
| CLS-02 | Invite by email, link or class code; teacher can approve | P0 |
| CLS-03 | Roles: owner teacher, co-teacher, student | P0 |
| CLS-04 | Announcements stream with comments (teacher can disable) | P0 |
| CLS-05 | Materials: files, links, whiteboards, recordings | P0 |
| CLS-06 | Start a class meeting from the class page | P0 |
| CLS-07 | Archive and restore a class | P1 |

### 4.7 Assignments (ASG)

| ID | Requirement | Priority |
| --- | --- | --- |
| ASG-01 | Create assignment with instructions, attachments, due date, points | P0 |
| ASG-02 | Students submit files, text or a whiteboard | P0 |
| ASG-03 | Late submissions flagged; teacher can allow or block | P0 |
| ASG-04 | Grading with points and written feedback; return to student | P0 |
| ASG-05 | Private comments between teacher and student | P1 |
| ASG-06 | Gradebook view and CSV export for the teacher | P1 |
| ASG-07 | Rubrics | P2 |

### 4.8 Communication (COM)

| ID | Requirement | Priority |
| --- | --- | --- |
| COM-01 | In-meeting chat (everyone and private to host) | P0 |
| COM-02 | Class discussion on announcements | P0 |
| COM-03 | Direct messages between users who share a class or contact | P1 |
| COM-04 | Attachments in chat and messages, malware scanned | P1 |
| COM-05 | Report and block users | P0 |

### 4.9 Host controls (HOST)

| ID | Requirement | Priority |
| --- | --- | --- |
| HOST-01 | Waiting room with admit, admit all, deny | P0 |
| HOST-02 | Mute participant, stop video, remove participant | P0 |
| HOST-03 | Lock meeting | P0 |
| HOST-04 | Assign co-hosts | P0 |
| HOST-05 | Participant permissions (chat, share, unmute, whiteboard) | P0 |
| HOST-06 | Breakout rooms | P1 |

### 4.10 Recording, captions, transcription (REC)

| ID | Requirement | Priority |
| --- | --- | --- |
| REC-01 | Local recording in the browser | P1 |
| REC-02 | Optional cloud recording within a documented storage quota | P1 |
| REC-03 | All participants see a clear recording indicator; joining participants are notified | P0 for any recording |
| REC-04 | Live captions | P1 |
| REC-05 | Transcripts saved with recording, opt-in | P2 |
| REC-06 | Playback and download of recordings by permitted users | P1 |

### 4.11 Calendar, files, notifications, settings

| ID | Requirement | Priority |
| --- | --- | --- |
| CAL-01 | Calendar of meetings, class sessions and assignment deadlines | P0 |
| CAL-02 | Reminders before meetings and deadlines | P1 |
| CAL-03 | iCal feed subscription | P2 |
| FILE-01 | Personal files with quota; classroom materials; saved boards and recordings | P0 |
| FILE-02 | Upload limits, type checks and malware scanning | P0 |
| NOT-01 | In-app notifications | P0 |
| NOT-02 | Email notifications with per-type preferences and unsubscribe | P0 |
| SET-01 | Settings for account, privacy, security, devices, notifications, accessibility | P0 |

### 4.12 Accessibility (A11Y)

| ID | Requirement | Priority |
| --- | --- | --- |
| A11Y-01 | WCAG 2.2 AA across all product and website pages | P0 |
| A11Y-02 | Full keyboard operation including meeting controls | P0 |
| A11Y-03 | Screen reader announcements for joins, leaves, hand raises, chat | P0 |
| A11Y-04 | Captions (see REC-04) | P1 |
| A11Y-05 | Reduced motion and high contrast respect system settings | P0 |
| A11Y-06 | Whiteboard content: text alternatives and export for assistive tech where feasible | P2 |

### 4.13 Website (WEB) and Admin (ADM)

The public website requirements are in section 6. Admin requirements are in `ADMIN_REQUIREMENTS.md` with IDs ADM-xx.

## 5. Non-functional requirements

| Area | Target (initial, to be refined in Phase 03) |
| --- | --- |
| Availability | 99.5% monthly for web app during beta; 99.9% target after launch |
| Meeting join time | Under 3 seconds from clicking Join on pre-join screen on a good connection |
| Media latency | Under 300 ms glass-to-glass in-region |
| Whiteboard sync | Remote strokes visible within 150 ms in-region |
| Meeting size | 50 participants with video at private beta; target 100+ later, measured not assumed |
| Page performance | Core Web Vitals "good" (LCP under 2.5 s, INP under 200 ms, CLS under 0.1) |
| Browser support | Last two versions of Chrome, Edge, Firefox, Safari; iOS Safari and Android Chrome |
| Security | See `SECURITY.md`; OWASP ASVS level 2 as baseline |
| Privacy | See `PRIVACY_REQUIREMENTS.md` |
| Accessibility | WCAG 2.2 AA |
| Recovery | Database RPO 15 minutes, RTO 4 hours at beta |

## 6. Public website requirements (WEB)

Pages: Home, Features, About, Contact, Help Center, System Status, Security, Accessibility, Privacy Policy, Terms of Service, Acceptable Use Policy, Cookie Policy, Community Guidelines, Sign up, Sign in.

- WEB-01 Every legal page shows version, effective date and a "Draft, pending legal review" notice until approved.
- WEB-02 No fabricated company details, addresses, certifications, customer logos, testimonials or user counts.
- WEB-03 Contact page uses a form or email; no physical address until one legally exists.
- WEB-04 Status page reflects real health checks, not static text.
- WEB-05 Cookie banner only if non-essential cookies are used; if analytics are cookieless, say so.
- WEB-06 Help Center articles only for features that exist.

## 7. Global acceptance rules

A feature is **done** only when:

1. It works in a production-like environment against real services (no mocks).
2. Server-side authorization is enforced and tested.
3. Unit and end-to-end tests cover the main path and key failure paths.
4. It meets accessibility criteria (keyboard, screen reader, contrast).
5. Personal data it touches is listed in the data inventory (`PRIVACY_REQUIREMENTS.md`).
6. Audit events exist for security-sensitive actions.
7. It is documented in the Help Center if user-facing.
8. `FEATURE_MATRIX.md` status is updated.
