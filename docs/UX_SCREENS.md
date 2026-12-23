# UX screens (Phase 02)

> Status: proposal for owner review. Each screen maps to a flow in `USER_FLOWS.md` (F1 to F17). Components refer to `DESIGN_SYSTEM.md`. Screens with a mockup are marked with the file in `design/mockups/`.

## Screen inventory

| # | Screen | Flow | Mockup |
| --- | --- | --- | --- |
| S1 | Welcome (sign in and sign up in one) | F1 | `../prototype/signup.html` |
| S2 | Email code, checking, wrong code | F1 | `../prototype/signup.html` |
| S3 | About you (new accounts) and setting up | F1 | `../prototype/signup.html` |
| S4 | Parent or guardian request (under 13) | F1, D-012 | `../prototype/signup.html` |
| S5 | Home | F3, F4 | `home.html`, `home-mobile.html` |
| S6 | Join meeting dialog | F4 | |
| S7 | Pre-join | F3, F4 | `prejoin.html` |
| S8 | In meeting (gallery) | F6 | `meeting.html` |
| S9 | In meeting with whiteboard | F7 | `meeting-whiteboard.html` |
| S10 | Waiting room (guest side and host panel) | F4, F6 | |
| S11 | Meeting ended | F6 | |
| S12 | Meetings list and schedule form | F5 | |
| S13 | Whiteboards list and standalone board | F8 | |
| S14 | Classrooms list, create class, join class | F9, F10 | |
| S15 | Class page: Stream | F9 | `class.html` |
| S16 | Class page: Classwork, People, Grades | F9, F11 | |
| S17 | Assignment (student) | F11 | `assignment.html` |
| S18 | Assignment grading (teacher) | F11 | |
| S19 | Calendar | F12 | |
| S20 | Files | | |
| S21 | Settings (Account, Security, Privacy, Devices, Notifications, Accessibility) | F13 | |
| S22 | Policy update prompt | F14 | |
| S23 | Report dialog | F15 | |
| S24 | Admin overview | F16 | `admin.html` |
| S25 | Admin user directory and user detail | F16, F17 | |

## Key screen specs

### S1 to S4 Sign in and sign up (revised, D-016)
See the clickable prototype `design/prototype/signup.html` and screenshots in `design/prototype/png/`.
- **Desktop:** split screen. Left: calm brand area (logo, one line, large faint ring). Right: the step, max 380 px wide.
- **Phone:** brand area at the top third, and the step sits in a sheet that rises from the bottom when the app opens.
- **Steps:** Create your account or Sign in to Connect (separate screens that link to each other, D-043; Google or email), Check your email (6 boxes), Checking your code (logo loader), About you (new accounts only: name and date of birth), Parent request (age 12), Setting up (logo loader, ring closes with a check), then Home fades in with a personal greeting.
- Every step slides in from the right (Back slides from the left). Focus moves to the first field of each step. A screen reader hears each status ("Code sent", "Checking your code", "Signed in").
- Do not reveal whether an email already has an account.

### S5 Home
Exactly the blueprint:
- Greeting ("Good morning, Ohinoyi") and date.
- New meeting (split button: Start now, Schedule, Get a link to share) and Join meeting (code field plus button).
- **Upcoming:** next meetings and class sessions today and tomorrow, each with time and Join (Join active 10 minutes before).
- **Due soon** (students) or **To grade** (teachers): only if the person has classes.
- **Recent whiteboards:** up to 4, with "Edited yesterday".
- Empty Home (new user): greeting, the two actions, and one line: "Your meetings and classes will show here."
- No statistics, no tips carousel, no upgrade.

### S7 Pre-join
- Left: camera preview (16:9, 12 px radius) with mic and camera toggles over it, mic level meter.
- Right: meeting title, "3 people are here" (names of up to 3), Join now (or Ask to join), device selects for mic, speaker (with Test), camera, and "Join without video" text button.
- Guests: name field above Join.
- Permission blocked: inline alert with browser-specific steps.

### S8 In meeting
- Dark. Status chips top left (Recording, Locked). Meeting title top centre on hover only.
- Gallery grid. Speaking outline. Bottom bar as specified in the design system.
- Right panel (People, Chat) opens beside the grid on desktop.
- Host-only items (Admit, Lock, Remove, Mute) appear only for hosts and co-hosts.

### S9 Meeting with whiteboard
- Board fills the stage on a light canvas even in the dark meeting shell (ink is designed for light backgrounds).
- Video filmstrip on the right (desktop) or top (tablet).
- Host bar above board: "Everyone can draw" / "Only you can draw" switch, Save to class, Stop presenting.

### S15 Class page, Stream
- Class header with class code (copy, Display big), Start class meeting.
- Live session row when a class meeting is in progress ("Class meeting in progress, Join").
- Upcoming work list (next 3 deadlines).
- Announcement composer ("Share something with your class") and announcement list.

### S17 Assignment, student
- Left: title, teacher, points, due date, instructions, attached materials.
- Right: "Your work" panel with status (Assigned, Turned in, Late, Graded), Add work (Upload, Link, New whiteboard), Turn in. After return: grade and feedback at top.
- Private comment to teacher below.

### S24 Admin overview
- Separate admin shell (no product nav), clearly labelled "Connect Admin".
- Stat row: Total users, New signups (7 days), Active users (30 days), Live meetings now.
- Registrations chart (line, 30 days) with data table toggle.
- Recent registrations table: name, email, registered, status.
- System health summary with link to Infrastructure.
- Any sample data shows a "Sample data" badge.

## Content rules for all screens

- Dates relative when recent ("Today, 4:00 PM", "Yesterday"), absolute otherwise, always in the user's time zone.
- Names over IDs everywhere in the product. IDs only in admin.
- Buttons are verbs. Headings are nouns. No em dashes.
