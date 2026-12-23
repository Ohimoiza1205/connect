# User flows

> Status: draft for owner review (Phase 00). These are the primary journeys. Detailed screens, states and edge cases are designed in Phase 02.

Each flow lists the steps, the success outcome and key edge cases. Target click counts are design goals, not hard rules.

## F1. Sign up and sign in (two screens, one flow, D-016, D-043)

Prototype: `design/prototype/signup.html`.

1. Visitor clicks **Start free** (opens **Create your account**, `/sign-up`) or **Sign in** (opens **Sign in to Connect**, `/sign-in`). Each screen links to the other.
2. Continue with Google, or type an email and press **Create account** or **Continue**. Both screens send the same code, so picking the wrong one still works: a known email signs in, a new email goes on to step 7.
3. **Check your email:** a 6-digit code arrives. Typing moves box to box by itself; pasting fills all six. The code is checked automatically when the last digit is entered.
4. **Checking your code:** the Connect logo turns while the code is checked (about one second).
5. Wrong code: the boxes shake gently, turn red and clear, with "That code isn't right." Resend becomes available after 30 seconds.
6. Returning user: "Signing you in", the ring closes with a check, and Home fades in with "Good morning, Ohinoyi".
7. New user: **What should we call you?** Name and date of birth, with the Terms line under Continue (version and timestamp recorded).
8. Age 13 and over: "Setting up your space", ring closes, Home fades in with their name. Age 12: parent or guardian request, then a waiting page that opens Connect by itself when they say yes. The parent can come back at `/parent` with an emailed link and take the permission back (D-066). Under 12: friendly stop, nothing stored.

Success: verified account, consent recorded, signup event recorded for Admin analytics.
Edge cases: email already registered (do not reveal whether an account exists on the public form; send an email instead), Google account email unverified, verification link expired, disposable email abuse, user under minimum age (stop and explain, store nothing beyond what law requires).

## F2. Sign in extras and recovery

Sign in uses the same steps as F1. Extras:
1. People who added a passkey can use it instead of a code (one tap on supported devices).
2. If MFA is enabled, the passkey or authenticator step comes after the code.
3. People land on the page they were trying to reach, or Home. New people land there too, after the welcome step.

Recovery: there is no password to forget by default. If someone loses access to their email, they contact support (identity checks defined in Phase 05).
Edge cases: rate limiting after repeated failures, locked account, suspended account (show reason and appeal route).

## F3. Start an instant meeting (target: 2 clicks)

1. Home, click **New meeting**.
2. Pre-join screen: camera preview, mic level, device menus, display name. Click **Join now**.
3. In the meeting, a share panel shows the link and code with a copy button.

Edge cases: camera or mic permission denied (explain how to allow, offer to join without), no devices, device in use by another app, poor network (warn, offer audio only).

## F4. Join a meeting

From a link: open link, pre-join screen, **Join now** (or **Ask to join** if waiting room or guest).
From Home: **Join meeting**, enter code or link, continue as above.
Guests: enter a display name, wait for host admission.

Edge cases: meeting not started (show "waiting for host" with start time), meeting locked, meeting ended, removed participant trying to rejoin (blocked for that meeting), invalid code.

## F5. Schedule a meeting

1. Meetings, **Schedule**.
2. Title, date, time, duration, time zone (defaults to user's), repeat, invitees, options (waiting room, guests allowed).
3. **Save**: invitations sent with .ics; meeting appears on calendar and Home.

Edge cases: invitee without account (email invite with link), editing or cancelling a recurring series vs one occurrence, time zone changes (daylight saving).

## F6. In-meeting experience

Bottom control bar: mic, camera, share, whiteboard, raise hand, reactions, chat, participants, more, leave.
- Toggle gallery or speaker view; pin a participant.
- Host opens participants panel: admit, mute, remove, make co-host, lock.
- Host starts recording: all participants see a persistent indicator and a notice; joining participants are told before entering.
- Leave: participant leaves; host chooses **Leave** (assign new host) or **End for all**.

Edge cases: network drop and reconnect, host leaves without assigning, browser tab backgrounded on mobile.

## F7. Teach on a whiteboard in a meeting

1. In meeting, click **Whiteboard**. Choose new board or an existing one.
2. Board opens for everyone in a stage view, video tiles shrink to a strip.
3. Host sets participants to **View** or **Edit**.
4. Teacher draws with stylus; students see strokes live.
5. On meeting end, the board is saved to the host's Whiteboards and, if the meeting belongs to a class, offered to add to class materials.

Edge cases: late joiner sees current board state, network drop during drawing (local changes merge on reconnect), large PDF import.

## F8. Standalone whiteboard

Whiteboards, **New whiteboard**, draw, autosaves. **Share** to invite editors or viewers. Export to PNG, SVG or PDF.

## F9. Create and run a class (teacher)

1. Classrooms, **Create class**: name, section, description.
2. Class page opens with tabs: Stream, Classwork, People, Grades.
3. **Invite**: share class code or link, or invite by email.
4. Post announcement; add materials.
5. **Start class meeting** from the class page; students see a **Join** button in the class and on Home.

Edge cases: student joins with wrong account, teacher removes a student (student loses access to class content, keeps their own submitted files per retention policy), co-teacher invited.

## F10. Join a class (student)

Classrooms, **Join class**, enter code, or open invite link. If approval is required, wait for teacher. Class appears in Classrooms and on Home; deadlines appear on Calendar.

## F11. Assignment lifecycle

1. Teacher: Classwork, **Create assignment**: title, instructions, attachments, points, due date, late policy.
2. Students notified (in-app and email per preference).
3. Student opens assignment, adds work (file, text or whiteboard), **Turn in**. Can **Unsubmit** before deadline.
4. Teacher reviews submissions, enters grade and feedback, **Return**.
5. Student is notified and sees grade and feedback.

Edge cases: late submission, resubmission after return, deleted student, file too large or infected.

## F12. Calendar

Calendar shows meetings, class sessions and deadlines in week and month views. Clicking an item opens it. Reminders follow notification preferences.

## F13. Account settings, data export and deletion

- Settings: Account, Security (password, MFA, sessions), Privacy (data export, delete account, consent history), Devices, Notifications, Accessibility.
- **Download my data**: request, email when ready, time-limited download link.
- **Delete account**: explain consequences (owned classes must be transferred or deleted), confirm with password or re-auth, grace period, cancellation link by email.

## F14. Policy change

1. Owner publishes a new policy version in Admin and marks it **material** or **minor**.
2. Material change: users are notified in advance by email and in-app; on next sign-in after effective date, they see the change summary and accept to continue.
3. Acceptance is recorded with version and timestamp.

## F15. Report abuse

From a participant menu, chat message, class post or profile: **Report**. Choose reason, optionally attach the specific content. Reporter gets confirmation; trust and safety review in Admin; outcome communicated where appropriate. **Block** is available immediately.

## F16. Owner: monitor signups

1. Owner signs in to Connect Admin with MFA.
2. Overview: total users, new signups, active users, live meetings, system health (real data only; sample data is labelled).
3. Users: searchable directory, filter by status and date, open a user for account metadata and actions.
4. Optional: owner enables "Notify me on new registration" (email or in-app digest).

## F17. Admin: suspend an account

1. Administrator or trust and safety opens a user.
2. **Suspend**, choose reason category and write a note (required).
3. User sessions revoked; user sees suspension notice on next sign-in.
4. Action recorded in audit log; reversible with **Reactivate**.
