# User flows

> Status: draft for owner review (Phase 00). These are the primary journeys. Detailed screens, states and edge cases are designed in Phase 02.

Each flow lists the steps, the success outcome and key edge cases. Target click counts are design goals, not hard rules.

## F1. Sign up

1. Visitor clicks **Sign up** on the website.
2. Chooses **Continue with Google** or enters name, email, password.
3. Confirms age eligibility (per legal decision on minors).
4. Accepts Terms of Service and acknowledges Privacy Policy (version and timestamp recorded).
5. Lands on Home with a banner asking them to verify their email.
6. Clicks the verification link; banner disappears.

Success: verified account, consent recorded, signup event recorded for Admin analytics.
Edge cases: email already registered (do not reveal whether an account exists on the public form; send an email instead), Google account email unverified, verification link expired, disposable email abuse, user under minimum age (stop and explain, store nothing beyond what law requires).

## F2. Sign in and recovery

1. User enters email and password, or uses Google.
2. If MFA is enabled, enters code or uses passkey.
3. Lands on the page they were trying to reach, or Home.

Recovery: **Forgot password** sends a single-use link; setting a new password signs out other sessions.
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
