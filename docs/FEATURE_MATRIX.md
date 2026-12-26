# Feature matrix

> Status values: **Planned** (not started), **In progress**, **Built** (works and is tested locally, not deployed anywhere), **Behind flag** (built, not generally available), **Beta**, **Released**. As of Phase 00, every feature is **Planned**. Nothing exists yet.
>
> Priority: P0 private beta, P1 public launch, P2 after launch. Phase numbers refer to `ROADMAP.md`.

| Area | Feature | Req ID | Priority | Phase | Status |
| --- | --- | --- | --- | --- | --- |
| Accounts | Sign-in and sign-up with a 6-digit email code (passwordless, D-016) | ACC-01 | P0 | 05 | Built |
| Accounts | Google sign-in | ACC-02 | P0 | 05 | Built (D-091), hidden until the owner adds a Google OAuth client and a fixed address |
| Accounts | Email verification (by the sign-in code itself) | ACC-03 | P0 | 05 | Built |
| Accounts | Optional password and recovery | ACC-04 | P1 | later | Planned (not needed while sign-in is passwordless) |
| Accounts | Profile (name, time zone, language, photo for adults) | ACC-05 | P0 | 05 | Built; photo D-092 |
| Accounts | Feedback from inside Connect, answered in Admin |  | P0 | 19 | Built (D-090) |
| Accounts | Session management | ACC-06 | P0 | 05 | Built |
| Accounts | User MFA and passkeys | ACC-07 | P1 | later | Planned |
| Accounts | Account deletion | ACC-08 | P0 | 05 / 16 | In progress (request, 30-day grace and undo built; the job that erases after 30 days comes in Phase 16) |
| Accounts | Data export | ACC-09 | P1 | 16 | Built (zip download in Settings, Privacy) |
| Accounts | Policy acceptance records | ACC-10 | P0 | 05 | Built |
| Accounts | Age gate (12+) | ACC-11 | P0 | 05 | Built |
| Accounts | Parental consent and minor protections | ACC-12 | P0 | 05 / 16 | In progress (email approval, parent page and taking permission back built, D-066; needs legal review before any under-13 user, D-022) |
| Meetings | Instant meetings | MEET-01 | P0 | 07 / 08 | Built |
| Meetings | Join by link or code, pre-join check | MEET-02 | P0 | 08 | Built (camera preview, device choice, microphone level, permission help) |
| Meetings | Scheduling | MEET-03 | P0 | 07 | Built (create, edit, cancel, time zones) |
| Meetings | Recurring meetings | MEET-04 | P1 | 07 | Built (daily, weekdays, weekly, every 2 weeks, monthly by date or weekday, chosen days, until a date; one date can be moved or left out, D-065, D-083) |
| Meetings | Invitations with .ics | MEET-05 | P0 | 07 | Built (email with calendar invite, updates and cancellations, .ics download, invite by name D-045) |
| Meetings | Meeting history | MEET-06 | P1 | 07 / 08 | Built (each day someone was there, with who came and the drawing, D-065) |
| Meetings | Say "I can't come" to an invitation, signed in or from the email | MEET-05 | P1 | 07 | Built (one date or all, only the host sees it, D-067) |
| Meetings | Join button on every page when a meeting is about to begin | MEET-05 | P1 | 07 | Built (time only, never the title, D-069) |
| Meetings | Guest access | MEET-07 | P1 | 08 | Built (name, then lobby; host can turn guests off) |
| Meetings | No time limits | MEET-08 | P0 | 08 | Built (no limit in the app; media server capacity is the only limit) |
| Meetings | Direct 1:1 calls that ring (D-025) | MEET-09 | P0 | 13 | Built (D-033): Call button in a conversation, ringing for 60 seconds, accept, decline, missed-call notice. Calls show in Messages (D-059) |
| Meetings | Call alert when Connect is closed | MEET-09 | P2 | App round 6 | Built (D-059), off until the server has keys. Adults only, opt in on each device. Not tried on a real phone yet |
| Meetings | Optional passcode per meeting (D-025) | MEET-10 | P1 | 07 | Built (hashed, throttled, asked before the lobby) |
| Meetings | Lobby: uninvited people and guests wait to be admitted (D-025) | MEET-11 | P0 | 07 / 08 | Built |
| Meetings | Feature tips with OK and don't show again (D-026) | MEET-12 | P1 | 07 / 08 | Built (Home and in-call tips, Settings switch) |
| Meetings | Plan, shared notes and to-dos that follow people home (D-047) | MEET-13 | P1 | 07 | Built (repeating meetings carry open to-dos forward; guests excluded) |
| Meetings | Polls, polls with right answers, questions with votes | MEET-14 | P2 | App round 13 | Built (results stay on the host's meeting page, D-083) |
| Meetings | Timer, reactions, one person large for everyone, hold space to talk, small window | MEET-15 | P2 | App round 13 | Built (D-083) |
| Meetings | Captions translated on the reader's own device | MEET-15 | P2 | App round 13 | Built (Chrome and Edge on computers only, D-083). Not tried with real speech |
| Meetings | Booking page | MEET-16 | P2 | App round 13 | Built (adults only, D-083) |
| Meetings | Back in the call by itself after a lost connection, sound only, hint when talking while muted | MEET-18 | P1 | 08 | Built (D-098). Tried in Chrome and Firefox, not on a real iPhone |
| Meetings | Write on a tablet while the call stays on the computer | MEET-19 | P1 | 09 | Built (hosts, signed in on both, D-098). Not tried on a real tablet |
| Meetings | Practice call with a practice student | MEET-17 | P1 | 08 | Built (a real call, closed to everyone else, nothing kept, D-095) |
| Home | Search across a person's own things, and planning a meeting by typing it (D-047) | HOME-01 | P1 | 07 | Built (Ctrl+K or the search box; messages are not searched) |
| Home | A class that is meeting now shows on Home, in Classes and as a notification (D-049) | HOME-02 | P1 | 11 | Built |
| Home | Missed calls with the caller's note and Call back (D-051) | HOME-02 | P2 | 13 | Built |
| Home | Where the whiteboard was left at the last meeting, for the host (D-051) | HOME-02 | P2 | 09 | Built |
| Video and audio | HD adaptive video | AV-01 | P0 | 08 | Built (720p, simulcast, adaptive stream) |
| Video and audio | Device selection | AV-02 | P0 | 08 | Built (before joining and during the call, under Effects) |
| Video and audio | Noise suppression | AV-03 | P1 | 14 | Built (browser noise suppression, on by default, switch in Effects) |
| Video and audio | Background blur and images, on device (D-026) | AV-04 | P0 | 08 | Built (slight blur, blur, 4 built-in images; before joining too, D-098; own uploads later) |
| Video and audio | Gallery and speaker views | AV-05 | P0 | 08 | Built (gallery, speaker view on computers, presenter layout with a video strip) |
| Video and audio | Connection quality, reconnection | AV-06 | P0 | 08 | Built (plain-words warnings, automatic reconnect, rejoin) |
| Video and audio | Mute, raise hand, reactions | AV-07 | P0 | 08 | Built ("Lower all" from three hands, D-098) |
| Screen sharing | Screen, window, tab | SHARE-01 | P0 | 10 | Built (screen, window or tab on computer browsers; one presenter at a time, a new share replaces the old; phones cannot share, so no button there) |
| Screen sharing | Tab audio | SHARE-02 | P1 | 10 | Built (tab or system sound where the browser offers it, shown as "with sound") |
| Screen sharing | Annotations | SHARE-03 | P2 | 10 | Built (pen in 5 colours over the shared screen for everyone in the call; presenter and host always, others when the presenter allows; not saved; not drawn on the presenter's real screen) |
| Screen sharing | Share permissions | SHARE-04 | P0 | 10 | Built (everyone or only hosts, set when scheduling and changeable in the call; enforced by the media server; host can stop a share) |
| Whiteboards | Core tools | WB-01 | P0 | 09 | Built (Excalidraw: pen, shapes, text, arrows, eraser, laser pointer, undo of your own changes, one stroke at a time; examples from a teacher can be followed step by step, D-071) |
| Whiteboards | Stylus support | WB-02 | P0 | 09 | Built (Excalidraw pen with pressure); owner stylus test still pending (D-017) |
| Whiteboards | Real-time collaboration | WB-03 | P0 | 09 | Built (live sync, pointers with names, under 1 s locally) |
| Whiteboards | Autosave and versions | WB-04 | P0 | 09 | Built (saved as you draw, automatic version every 10 minutes, Save version, restore) |
| Whiteboards | In-meeting whiteboard | WB-05 | P0 | 09 | Built (host opens it for everyone, can let only themselves draw, or give one person the pen, D-064; own whiteboards can be brought in, D-071) |
| Whiteboards | PDF and image import | WB-06 | P1 | 09 | Built (PDF pages, up to 30, and images, turned into pictures in the browser, locked in place) |
| Whiteboards | Export | WB-07 | P1 | 09 | Built (PDF with a page for each slide, PNG and SVG, D-087) |
| Whiteboards | Board permissions | WB-08 | P0 | 09 | Built (owner, link sharing off, view or draw, per-person changes and removal) |
| Whiteboards | Multiple pages | WB-09 | P1 | 20 | Built (imported pages, D-073, and slides, D-087; a separate board for each page is not planned) |
| Whiteboards | Notes, formulas, graphs, templates, mind maps, tables, stamps, covers, paper, tidy shapes | WB-10 | P1 | 09 | Built (D-087) |
| Whiteboards | Timer, voting, everyone writes first, follow me, presenting | WB-11 | P1 | 09 | Built (D-087) |
| Whiteboards | Ready-made math and physics lessons, practice questions, diagrams, flowchart from text | WB-13 | P1 | 09 | Built (12 lessons, 12 topics of questions, 24 diagrams, D-095) |
| Whiteboards | Calculator, graphs with sliders, ruler and protractor | WB-14 | P2 | 09 | Built (D-095) |
| Whiteboards | Keep the whiteboard of a call as a PDF, without an account | WB-15 | P1 | 09 | Built (made on the person's own device, D-095) |
| Whiteboards | Video of the board with your voice | WB-12 | P2 | 09 | Built (made and kept on the device, D-087) |
| Classrooms | Create class | CLS-01 | P0 | 11 | Built (name, section, description) |
| Classrooms | Invite and class codes | CLS-02 | P0 | 11 | Built (7-character code and link, rate limited; email invites bound to the invited address; optional teacher approval; code reset) |
| Classrooms | Class roles | CLS-03 | P0 | 11 | Built (owner teacher, co-teacher, student; remove, leave, transfer ownership) |
| Classrooms | Announcements | CLS-04 | P0 | 11 | Built (stream; students can post if allowed; teachers can turn comments off) |
| Classrooms | Materials | CLS-05 | P0 | 11 | Built (files, links, whiteboards; recordings come with Phase 15) |
| Classrooms | A picture of the lesson's whiteboard for the class, after the teacher looked at it (D-055) | CLS-05 | P2 | 11 | Built |
| Classrooms | Class meeting | CLS-06 | P0 | 11 | Built (standing class meeting; members skip the lobby; live indicator; co-teachers join as participants until co-hosts in Phase 14) |
| Classrooms | Archive | CLS-07 | P1 | 11 | Built (archive is read-only for everyone; restore and delete by the owner) |
| Assignments | Create assignment | ASG-01 | P0 | 12 | Built (D-032); files first, then Assign or Save for later (D-064) |
| Assignments | Submissions | ASG-02 | P0 | 12 | Built (D-032); answers save themselves and stay private until turned in (D-047); each student can write on their own copy of a whiteboard (D-071) |
| Assignments | Deadlines and late work | ASG-03 | P0 | 12 | Built (D-032); reminders in Phase 13 |
| Assignments | Grading and feedback | ASG-04 | P0 | 12 | Built (D-032); comments, ticks and pen on the page itself (D-064) |
| Assignments | Private comments | ASG-05 | P1 | 12 | Built (D-032) |
| Assignments | Gradebook and export | ASG-06 | P1 | 12 | Built (D-032), CSV export |
| Assignments | Grading tables (rubrics) | ASG-07 | P2 | App round 13 | Built (D-083) |
| Assignments | Quizzes that mark themselves | ASG-08 | P2 | App round 13 | Built (one or several right answers, short answers, longer ones for the teacher, tries, D-083) |
| Assignments | Give out work and posts at a later time | ASG-01 | P2 | App round 13 | Built (needs the worker, D-083) |
| Assignments | Saved comments, topics, copy to another class | ASG-04 | P2 | App round 13 | Built (D-083) |
| Classrooms | Attendance of class meetings, with a CSV file | CLS-06 | P2 | App round 13 | Built (days only, never times, D-083) |
| Communication | Meeting chat | COM-01 | P0 | 08 / 13 | Built (in-call chat, not saved by design; direct messages cover saved conversations, D-033) |
| Communication | Class discussions | COM-02 | P0 | 11 | Built (class comments on announcements) |
| Communication | Direct messages | COM-03 | P1 | 13 | Built (D-033, two panes and live updates D-045) |
| Communication | Attachments | COM-04 | P1 | 13 | Built (D-033), with the virus scan of FILE-02 |
| Communication | Answer one message, reactions | COM-03 | P2 | App round 13 | Built (D-083) |
| Communication | Voice messages | COM-04 | P2 | App round 13 | Built (3 minutes at most, played in the page, D-083). Not tried on a real iPhone |
| Communication | Send a message later | COM-03 | P2 | App round 13 | Built (needs the worker; contact rules are asked again when it goes out, D-083) |
| Communication | Report and block | COM-05 | P0 | 13 | Built (D-033): block, report with optional message excerpt, Admin report queue |
| Host controls | Waiting room | HOST-01 | P0 | 08 | Built (lobby with admit, deny, admit all; a line above the controls, D-098) |
| Host controls | Mute, stop video, remove | HOST-02 | P0 | 08 / 14 | Built (mute, mute all, stop video, remove) |
| Host controls | Lock meeting | HOST-03 | P0 | 08 | Built (plus end for everyone) |
| Host controls | Co-hosts | HOST-04 | P0 | 14 | Built (host picks co-hosts; class teachers are co-hosts in class meetings) |
| Host controls | Participant permissions | HOST-05 | P0 | 14 | Built (chat, unmute, video, screen share; Allow to talk and Let draw per person) |
| Host controls | Breakout rooms | HOST-06 | P1 | 14 | Built (up to 50 rooms, auto or manual, move, join, message all, timer) |
| Recording | Local recording | REC-01 | P1 | 15 | Built (hosts and co-hosts; call tab plus everyone's sound, saved on their computer) |
| Recording | Cloud recording | REC-02 | P1 | 15 / 20 | Not started: needs object storage and LiveKit Egress chosen at launch (owner) |
| Recording | Recording consent and indicator | REC-03 | P0 | 15 | Built (notice in every room, before joining, label, consent record) |
| Recording | Live captions | REC-04 | P1 | 15 | Built (on-device speech recognition only; browsers without it see others' captions) |
| Recording | Transcripts | REC-05 | P2 | 15 | Built (text transcript saved next to a local recording when captions are on) |
| Recording | Lesson replay: whiteboard and voices in step, 18 and over only, with their yes | REC-07 | P1 | after 18 | Built (D-096). Not tried on a real phone or in Safari |
| Recording | Playback and download | REC-06 | P1 | 15 / 20 | Partly: local recordings play in any video player; playback in Connect waits for REC-02 |
| Calendar | Calendar view | CAL-01 | P0 | 13 | Built (D-033): a week of hours on computers, a list of days on phones (D-045, D-059) |
| Calendar | Reminders | CAL-02 | P1 | 13 | Built (D-033): 10 minutes before meetings, 24 hours before due work, needs the worker |
| Calendar | iCal feed | CAL-03 | P2 | 13 | Built (D-033): private address, resettable |
| Storage | Files and quotas | FILE-01 | P0 | 11 / 13 | In progress (class materials with a 500 MB per-person quota; personal files page in Phase 13) |
| Storage | Upload safety | FILE-02 | P0 | 11 | Built (D-031, D-080): 20 MB limit, type checked from content, virus scan before a file is stored, safe download headers |
| Notifications | In-app | NOT-01 | P0 | 13 | Built (D-033) |
| Notifications | Email with preferences | NOT-02 | P0 | 05 / 13 | Built (D-033): per-type email choices, signed one-click unsubscribe |
| Settings | Settings pages | SET-01 | P0 | 05 / 07 | Planned |
| Accessibility | WCAG 2.2 AA | A11Y-01 | P0 | All, audit 18 | Planned |
| Accessibility | Keyboard operation | A11Y-02 | P0 | All | Planned |
| Accessibility | Screen reader announcements | A11Y-03 | P0 | 08 onward | Planned |
| Accessibility | Reduced motion and contrast | A11Y-05 | P0 | 02 onward | Planned |
| Website | Public pages | WEB-01..06 | P0 | 04 | In progress (built and tested, not deployed; policies are drafts pending legal review) |
| Admin | Separate staff accounts, two-step sign-in (email code and authenticator), short sessions | ADM-AC-01, 02, 04 | P0 | 06 | Built (staff passkeys deferred, D-036) |
| Admin | Roles enforced on the server, 403 and logging on refusal | ADM-AC-03 | P0 | 06 | Built |
| Admin | Optional IP allowlist, separate /admin path, not indexed | ADM-AC-05 | P0 | 06 | Built |
| Admin | No content access, checked by an automated test | ADM-AC-07 | P0 | 06 | Built |
| Admin | Staff invitations (72 hours), removal signs out at once | ADM-AC-08 | P0 | 06 | Built, switched off: Admin is owner-only (D-024) |
| Admin | Who can join: anyone, or invited people only | M6 | P0 | 19 | Built (D-072), switched on by the owner |
| Admin | Overview | ADM 3.1 | P0 | 06 | Built (open alerts and system checks on the page) |
| Admin | User directory and account detail | ADM 3.2 | P0 | 06 | Built (storage per user on Operations) |
| Admin | Sign-up analytics | ADM 3.3 | P0 | 06 | Built (no referral tracking, by choice) |
| Admin | Registration notifications | ADM 3.4 | P0 | 06 | Built: off, instant email, or a daily summary (D-038) |
| Admin | Security view | ADM 3.10 | P0 | 06 | Built (staff events; alerts for failed sign-ins and new networks, D-038) |
| Admin | Account actions: pause, reactivate, sign out everywhere, mark for deletion | ADM 3.11 | P0 | 06 | Built (password reset not applicable: no passwords) |
| Admin | Audit log, append-only, CSV export for Owner and Auditor | ADM 3.13 | P0 | 06 | Built |
| Admin | Feature flags with percentage, named accounts and history (logic only: the page was removed until a feature uses one, D-050) | ADM 3.14 | P0 | 06 | In progress |
| Admin | Pause new accounts or guests for everyone | D-050 | P0 | 18 | Built |
| Admin | Legal compliance view | ADM 3.16 | P0 | 06 | Built (read-only; publishing policy versions from Admin comes in Phase 16) |
| Admin | Operations: services, job history, alerts, live meetings with emergency end, class counts, use, storage | ADM 3.5 to 3.9 | P0 / P1 | 17 | Built (D-038). CPU, memory and bandwidth need the hosting provider |
| Admin | Calls: history, length, trends, findings, one call minute by minute, CSV (D-100) | ADM 3.19 | P1 | 17 | Built |
| Admin | Usage report download (CSV, daily counts) | ADM 3.18 | P1 | 17 | Built |
| Admin | Cost management | ADM 3.17 | P1 | 17 | Not started: needs hosting provider billing exports |
| Admin | Support inbox and email management | ADM 3.12, 3.15 | P1 | 19 | Planned |

## Fair-use limits (proposed, to confirm)

"No subscription restrictions" does not mean unlimited infrastructure. Proposed safety and cost limits, applied equally to everyone and published openly:

| Resource | Proposed initial limit | Reason |
| --- | --- | --- |
| Participants per meeting | 50 with video (beta) | Media server capacity, measured in Phase 08 |
| Meeting duration | No limit; idle meetings with no participants end after 10 minutes | Cost |
| Personal file storage | 5 GB per user (beta) | Storage cost |
| Cloud recording storage | Counted in storage quota; recordings auto-expire after a documented period unless kept | Storage cost |
| Upload size | 100 MB per file | Abuse and cost |
| Classroom size | 200 members | Performance and moderation |

These values are placeholders until measured. See `DECISIONS.md`, D-OPEN-03.
