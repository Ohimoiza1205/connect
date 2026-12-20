# Feature matrix

> Status values: **Planned** (not started), **In progress**, **Built** (works and is tested locally, not deployed anywhere), **Behind flag** (built, not generally available), **Beta**, **Released**. As of Phase 00, every feature is **Planned**. Nothing exists yet.
>
> Priority: P0 private beta, P1 public launch, P2 after launch. Phase numbers refer to `ROADMAP.md`.

| Area | Feature | Req ID | Priority | Phase | Status |
| --- | --- | --- | --- | --- | --- |
| Accounts | Sign-in and sign-up with a 6-digit email code (passwordless, D-016) | ACC-01 | P0 | 05 | Built |
| Accounts | Google sign-in | ACC-02 | P0 | 05 | Built, hidden until the owner adds a Google OAuth client |
| Accounts | Email verification (by the sign-in code itself) | ACC-03 | P0 | 05 | Built |
| Accounts | Optional password and recovery | ACC-04 | P1 | later | Planned (not needed while sign-in is passwordless) |
| Accounts | Profile (name, time zone, language; avatar upload later) | ACC-05 | P0 | 05 | Built (no avatar upload yet) |
| Accounts | Session management | ACC-06 | P0 | 05 | Built |
| Accounts | User MFA and passkeys | ACC-07 | P1 | later | Planned |
| Accounts | Account deletion | ACC-08 | P0 | 05 / 16 | In progress (request, 30-day grace and undo built; the job that erases after 30 days comes in Phase 16) |
| Accounts | Data export | ACC-09 | P1 | 16 | Planned |
| Accounts | Policy acceptance records | ACC-10 | P0 | 05 | Built |
| Accounts | Age gate (12+) | ACC-11 | P0 | 05 | Built |
| Accounts | Parental consent and minor protections | ACC-12 | P0 | 05 / 16 | In progress (email approval by a parent built; needs legal review before any under-13 user, D-022) |
| Meetings | Instant meetings | MEET-01 | P0 | 07 / 08 | Planned |
| Meetings | Join by link or code, pre-join check | MEET-02 | P0 | 08 | Planned |
| Meetings | Scheduling | MEET-03 | P0 | 07 | Planned |
| Meetings | Recurring meetings | MEET-04 | P1 | 07 | Planned |
| Meetings | Invitations with .ics | MEET-05 | P0 | 07 | Planned |
| Meetings | Meeting history | MEET-06 | P1 | 07 | Planned |
| Meetings | Guest access | MEET-07 | P1 | 08 | Planned |
| Meetings | No time limits | MEET-08 | P0 | 08 | Planned |
| Video and audio | HD adaptive video | AV-01 | P0 | 08 | Planned |
| Video and audio | Device selection | AV-02 | P0 | 08 | Planned |
| Video and audio | Noise suppression | AV-03 | P1 | 14 | Planned |
| Video and audio | Backgrounds | AV-04 | P1 | 14 | Planned |
| Video and audio | Gallery and speaker views | AV-05 | P0 | 08 | Planned |
| Video and audio | Connection quality, reconnection | AV-06 | P0 | 08 | Planned |
| Video and audio | Mute, raise hand, reactions | AV-07 | P0 | 08 | Planned |
| Screen sharing | Screen, window, tab | SHARE-01 | P0 | 10 | Planned |
| Screen sharing | Tab audio | SHARE-02 | P1 | 10 | Planned |
| Screen sharing | Annotations | SHARE-03 | P2 | 10 | Planned |
| Screen sharing | Share permissions | SHARE-04 | P0 | 10 | Planned |
| Whiteboards | Core tools | WB-01 | P0 | 09 | Planned |
| Whiteboards | Stylus support | WB-02 | P0 | 09 | Planned |
| Whiteboards | Real-time collaboration | WB-03 | P0 | 09 | Planned |
| Whiteboards | Autosave and versions | WB-04 | P0 | 09 | Planned |
| Whiteboards | In-meeting whiteboard | WB-05 | P0 | 09 | Planned |
| Whiteboards | PDF and image import | WB-06 | P1 | 09 | Planned |
| Whiteboards | Export | WB-07 | P1 | 09 | Planned |
| Whiteboards | Board permissions | WB-08 | P0 | 09 | Planned |
| Whiteboards | Multiple pages | WB-09 | P1 | 09 | Planned |
| Classrooms | Create class | CLS-01 | P0 | 11 | Planned |
| Classrooms | Invite and class codes | CLS-02 | P0 | 11 | Planned |
| Classrooms | Class roles | CLS-03 | P0 | 11 | Planned |
| Classrooms | Announcements | CLS-04 | P0 | 11 | Planned |
| Classrooms | Materials | CLS-05 | P0 | 11 | Planned |
| Classrooms | Class meeting | CLS-06 | P0 | 11 | Planned |
| Classrooms | Archive | CLS-07 | P1 | 11 | Planned |
| Assignments | Create assignment | ASG-01 | P0 | 12 | Planned |
| Assignments | Submissions | ASG-02 | P0 | 12 | Planned |
| Assignments | Deadlines and late work | ASG-03 | P0 | 12 | Planned |
| Assignments | Grading and feedback | ASG-04 | P0 | 12 | Planned |
| Assignments | Private comments | ASG-05 | P1 | 12 | Planned |
| Assignments | Gradebook and export | ASG-06 | P1 | 12 | Planned |
| Assignments | Rubrics | ASG-07 | P2 | 12 | Planned |
| Communication | Meeting chat | COM-01 | P0 | 08 / 13 | Planned |
| Communication | Class discussions | COM-02 | P0 | 11 | Planned |
| Communication | Direct messages | COM-03 | P1 | 13 | Planned |
| Communication | Attachments | COM-04 | P1 | 13 | Planned |
| Communication | Report and block | COM-05 | P0 | 13 | Planned |
| Host controls | Waiting room | HOST-01 | P0 | 08 | Planned |
| Host controls | Mute, stop video, remove | HOST-02 | P0 | 08 | Planned |
| Host controls | Lock meeting | HOST-03 | P0 | 08 | Planned |
| Host controls | Co-hosts | HOST-04 | P0 | 14 | Planned |
| Host controls | Participant permissions | HOST-05 | P0 | 14 | Planned |
| Host controls | Breakout rooms | HOST-06 | P1 | 14 | Planned |
| Recording | Local recording | REC-01 | P1 | 15 | Planned |
| Recording | Cloud recording | REC-02 | P1 | 15 | Planned |
| Recording | Recording consent and indicator | REC-03 | P0 | 15 | Planned |
| Recording | Live captions | REC-04 | P1 | 15 | Planned |
| Recording | Transcripts | REC-05 | P2 | 15 | Planned |
| Recording | Playback and download | REC-06 | P1 | 15 | Planned |
| Calendar | Calendar view | CAL-01 | P0 | 13 | Planned |
| Calendar | Reminders | CAL-02 | P1 | 13 | Planned |
| Calendar | iCal feed | CAL-03 | P2 | 13 | Planned |
| Storage | Files and quotas | FILE-01 | P0 | 07 / 11 | Planned |
| Storage | Upload safety | FILE-02 | P0 | 07 | Planned |
| Notifications | In-app | NOT-01 | P0 | 13 | Planned |
| Notifications | Email with preferences | NOT-02 | P0 | 05 / 13 | Planned |
| Settings | Settings pages | SET-01 | P0 | 05 / 07 | Planned |
| Accessibility | WCAG 2.2 AA | A11Y-01 | P0 | All, audit 18 | Planned |
| Accessibility | Keyboard operation | A11Y-02 | P0 | All | Planned |
| Accessibility | Screen reader announcements | A11Y-03 | P0 | 08 onward | Planned |
| Accessibility | Reduced motion and contrast | A11Y-05 | P0 | 02 onward | Planned |
| Website | Public pages | WEB-01..06 | P0 | 04 | In progress (built and tested, not deployed; policies are drafts pending legal review) |
| Admin | See `ADMIN_REQUIREMENTS.md` | ADM-xx | P0 / P1 | 06, 17 | Planned |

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
