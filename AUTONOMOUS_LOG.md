# Autonomous log

Work done without the owner present, one section per track. Each entry says what was argued, what was decided and why.

## App experience (sign-in, dashboard, meetings, whiteboards, classes, messages, calendar, settings)

### Round 1, 2026-12-23

**Audit.** The app ran with realistic data (a teacher, a student, three classes, meetings, work, messages) and every screen was captured on a computer and a phone. The server side was solid. The screens were not: nine text links as navigation that wrapped to two lines on phones, a Home that only knew about meetings, no faces, no icons, the same bordered list everywhere, and placeholder sentences such as "Past meetings will appear here once calls are live".

**Debate, pass 1.** Four reviewers with different jobs and different models read the code, the screenshots and a draft plan.

| Proposal | Challenge | Outcome |
| --- | --- | --- |
| A ring that fills up as a meeting approaches, as the product's signature | Designer: "gimmicky as a system", it reads as a timer and has no honest starting point | Dropped. The ring stays for loading, for signing in and for joining |
| Home as a dashboard | Designer: use the logo's dot instead. The dot is you, on a line through the day, and every meeting is a gap in the line | Accepted |
| Attendance with durations in meeting recaps | Security: that is surveillance of pupils and staff | Durations will not be shown |
| Anonymous class pulse over the call's data channel | Security and architect: every browser can see the sender, so it is not anonymous | Has to go through the server, counts only |
| Search that finds people | Security: must never be a directory. Only classmates and people you already talk to, never emails | Accepted as a rule |
| Live updates over a new socket | Architect: one merged request every few seconds is enough on one server and has less to break | Accepted |

**Debate, pass 2.** A sceptic argued as a 68 year old father, a teacher with 120 students and a 13 year old.

- "A vertical day line buries my 60 ungraded reports." Needs you now comes before the day.
- "Who would you like to talk to?" with an email box is wrong for a child with a class code. New people get three plain ways in instead.
- "Good evening, Grace" takes the best place on the page to say nothing. Replaced by the date and the next thing.
- Phone tabs: Home, Messages, Classes, Meetings, More. "Whiteboards", not "Boards".
- Sign-in picture: the designer wanted a stock photo, the sceptic wanted nothing. Decided against both: the picture is the logo itself, with a family inside the ring and the person they are calling as the dot. The dot moves closer with each step and takes its place when the code is right. Not loaded on phones.

**Overruled.** The sceptic voted to cut search. It stays planned, because teachers with many classes need it, but as a visible box and not only a keyboard shortcut.

**Built after the debate.** Shell, Home, sign-in, Messages, Calendar, Meetings, Classes, Whiteboards, Notifications, Settings. Details in D-045.

**Decisions made while building.**

- *Inviting by name leaks addresses.* The first version stored the classmate's email on the invite, and the host's page listed it. A flag now marks invites picked by name, and the address is left out of the host's page, their download and everyone's calendar file.
- *A deleted account in a conversation* crashed the page. The conversation now stays, with "Deleted account" and no way to write.
- *Handing in a copy, not the original.* A student could keep drawing on a board after turning it in, and a meeting's board belongs to the teacher. A copy solves both.
- *Ending a meeting deleted the record of who was there*, so nobody could look back. Accounts are kept as "ended"; guests are still forgotten.
- *Colours instead of profile pictures.* Pictures need storage, moderation and a policy for children. A stable colour with initials gives most of the recognition for none of the risk.
