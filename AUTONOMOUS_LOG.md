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

- _Inviting by name leaks addresses._ The first version stored the classmate's email on the invite, and the host's page listed it. A flag now marks invites picked by name, and the address is left out of the host's page, their download and everyone's calendar file.
- _A deleted account in a conversation_ crashed the page. The conversation now stays, with "Deleted account" and no way to write.
- _Handing in a copy, not the original._ A student could keep drawing on a board after turning it in, and a meeting's board belongs to the teacher. A copy solves both.
- _Ending a meeting deleted the record of who was there_, so nobody could look back. Accounts are kept as "ended"; guests are still forgotten.
- _Colours instead of profile pictures._ Pictures need storage, moderation and a policy for children. A stable colour with initials gives most of the recognition for none of the risk.

### Round 2, 2026-12-23: finish what is there, and remember

**Critique.** Fresh reviewers who had not seen the first round took the running app apart: a designer with only the pictures, a tester with only the code, and a critic playing three people who had never used it. They proved 13 defects, all fixed (among them: someone removed from a class could still open its old meetings, a calendar file showed the host's address, nobody was told when a guest was waiting) and named the weakest places: the call, handing in and grading, no search, whiteboards on a phone, and that a meeting leaves nothing behind.

**Debate.**

| Proposal | Challenge | Outcome |
| --- | --- | --- |
| The call shows who is speaking with moving rings | The owner called an earlier call screen too playful | No motion. Two people fill the screen, more share it evenly, and people without a camera get their colour |
| Tell people that others can hear them | Tester: that is the first question in every call | A quiet line, sent by the other person's own browser, so it is only said when it is true |
| Save schoolwork while the student types | Security: then the teacher watches a child think | It saves by itself, and teachers see nothing at all until it is turned in |
| Search over messages too                                          | Security: private text ends up in logs, and results from someone who blocked you hurt   | A person's own things and their own conversations, except with someone who blocked them or whom they blocked. Sent in the body of the request, never logged |
| Understand "Algebra tomorrow 4pm with Maya" with a language model | Everything has to be free, and private | Plain rules that run on the person's own device |
| Meeting summaries made by AI from the sound | Costs money, stores speech, and records children | Not built. People write down what matters, in one line |
| Notes for everyone in the call | Security: guests come and go; a child must not get tasks from an adult they do not know | Accounts only. Only hosts give to-dos to others, only to someone they could also write to, and that person can say no |
| Someone who came once to a weekly meeting reads all its notes | Security: they would see what was said before and after | They read the days they were there. Class members read from the day they joined |

**The idea worth keeping: a meeting that remembers.** The host writes a plan. In the call there is one line to write on, and "Samuel will bring the stopwatch by Friday" becomes a to-do for Samuel with the right day. It waits on Samuel's Home, where one press finishes it. The next time the same meeting starts, what is still open is on top.

**Decisions made while building.**

- _A test caught lost words._ Leaving the plan box called the function that throws away unsaved text (made for buttons that send the same words themselves). There is now a separate one that saves first.
- _A plain signal instead of the note itself_ goes to the others in the call, and they read it from the server. So nobody can fake a note in someone else's name.
- _Calling someone rings at once._ A reviewer wanted "are you sure?" first. Kept as it is: every phone works this way, and hanging up is one press.
- _One page heading._ The page before a call had its title twice, once for each screen size. The accessibility test counts them, and it is now one heading that moves.

### Round 3, 2026-12-23: the parts people come back to

**Critique.** New reviewers, again without the history, looked at the running app and its code. What mattered most: words could be lost when two windows were open, calling someone was more work than it should be, pupils could not see that their class was meeting, and a list of whiteboards was only a list of names. The security track then reviewed the result twice, with six and eight findings. All are fixed.

**What was weighed.**

| Question | Against the first idea | Decided |
| --- | --- | --- |
| Two windows save the same answer. Does the newest win? | The older window then removes newer work without a word | Every save names the version it started from. When two differ, the person sees both and chooses |
| Keep unsent words on the computer? | The next pupil at a shared school computer could see them | In the tab only, under the account's id, cleared on signing out |
| Should Answer be ready for the Enter key when a call comes in? | Someone who is typing would answer by accident | No button takes the keyboard. Decline, Voice only, Answer |
| Email everyone when a class starts meeting? | The class has started before the email is read | A notification and a line on Home while it is on. No email |
| Save a picture of each whiteboard? | A second copy of a drawing to protect and to erase | Drawn from the board when it is asked for, as plain shapes, after the same access check. No copy |
| May someone who came once read all notes of a weekly meeting? | They would read days they were not there | The days a person was there are kept for 12 months, and those are the days they can read |

**Measured with a busy school.** The security track filled a copy with 20,000 people, 500 classes and a million messages. The list of coming meetings on Home went from 700 ms to 37 ms. A long class stream comes in pages. Whiteboard pictures are drawn one at a time, with a size limit, because drawing a big one held up the whole server.

**Simpler screens.** Messages opens the newest conversation on a computer and only the list on a phone. A pupil's grades are a list with the grade in large type, and the teacher's words stay in view while the work is improved. One meeting has the plan and notes on the left, the link and the people on the right. Time zones are called "Chicago, Central Time".

### Round 4, 2026-12-23: when things go wrong, and the first visit

**Critique.** Four reviewers without the history: a designer, a tester who tried to break it, a first-time teacher and pupil, and later a sceptic with a security engineer. The tester found 15 defects, most of them in moments nobody plans for: a lost connection, a double press, two people calling each other at once, a pupil taking work back while the teacher grades an old page.

**What was weighed.**

| Idea | Against it | Built |
| --- | --- | --- |
| A handwritten note for someone who does not answer a call | Nobody can check a drawing for abuse without staff looking at private pictures, and children use Connect | A typed note, sent as an ordinary message that can be reported and blocked like any other |
| Show on Home where the whiteboard was left at the last meeting | Someone invited today would see a drawing from before they came | Only the host sees the picture |
| Show a missed call from anyone | A pupil would be asked to call an adult back, with the adult's words on the page | "Call back" is not offered to anyone under 18, and the words are hidden there |

**What changed.**

- A failed press says so and keeps every word. A double press sends once.
- Two people who call each other at the same moment land in the same call.
- Work a pupil took back cannot be returned from an old page, and its words stay hidden from the teacher.
- A class link opens the sign-up screen, 150 pupils can be invited at once, and a new assignment shows among the class posts.
- On a phone the class code sits under People once the class has pupils, so posts start higher. Home says "See details" for a meeting that is days away, not "Join".
- A changed meeting time is emailed and notified.

**Caught by the tests.** With new accounts paused, someone whose code was right stayed on the code screen, where that code could never work again. They now go back to the start. A Turn in bar that stays on screen on phones covered the last way to add work, so it only stays once there is something to turn in.

**Left out, on purpose.** A photo of your own on a profile needs its own debate about children and moderation.

### Round 5, 2026-12-23: calls that tell the truth, large text, and the lesson for whoever was away

**How it started.** Three fresh reviewers used the running app: one held calls with two to four people and pulled the network out, one used only a keyboard, a screen reader's view and 24 px text at 320 and 390 px, one was a designer comparing every page with the best of its kind. I also ran the app in Safari's engine (WebKit) for the first time: everything but calls works there in this container, which has no WebRTC in that engine, so calls in Safari still need a real device.

**What the reviewers found, and what was done**

| Found | Done |
| --- | --- |
| A hand raised in a breakout room reached nobody | The server tells the hosts, wherever they are, with one press to go there |
| Turning off your own camera said that the host did it | The call knows who did what |
| A lost connection looked like a frozen meeting | It says so, comes back, and the chat notes that you were away |
| The whiteboard closed for a host who came back, and the chat was lost between rooms | Both survive |
| The switches before a call looked on when the camera was blocked or in use | They show what is really happening, and how to fix it |
| At 24 px text the pupil's page and grading ran off a phone's screen, buttons cut their words | Sizes follow the reader's letters everywhere. A new `tight:` variant measures the width in letters, not pixels |
| Removing or deleting something threw a keyboard user to the top of the page | `KeepPlace` keeps the focus in the part of the page they were in |
| One press deleted a post or a message for everyone | It asks first |
| Nothing told a screen reader about a new message or someone waiting in the lobby | Both are spoken |
| The pupil's assignment page put the work in a narrow box at the side | The work is the page, with three buttons to add to it |
| A class page was a list of notices | What is due next comes first, writing is one quiet line until needed |

**Debate: "Share this lesson"**

The idea: after a class meeting, one button gives the class what was drawn. A sceptic (also asked to think as a teacher) and a security engineer each read the code and argued separately.

| Question | Views | Decided |
| --- | --- | --- |
| Is it needed at all? | Sceptic: only for pupils who were away. "Keep a copy" works only for people who were in the call. A teacher can do it today in five steps, which nobody does with the next class at the door | Build it, small |
| A frozen copy of the board? | Security: no. A copy keeps photos that were deleted from the board, the owner can still draw on it, and removing it from the class leaves it behind. It needs a new kind of board | Neither copy nor board: **a picture**. It is made in the teacher's browser from what is on the screen, so the class gets exactly what the teacher saw. It goes in as an ordinary file: no erased strokes, nobody can draw on it, it counts towards the space, and Remove removes it |
| Where? | Sceptic: the screen after the call misses the teacher who closes the tab | There, and on Classwork until it is shared, put away, or 18 hours old |
| Old drawings from earlier lessons | Both: a class has one board for ever | Offered only after a new change, the picture shows everything, and the text says so |
| Two teachers, two presses, a change in between | Security: the database must decide | One row is marked with the exact change that was shared. Anyone late gets "The whiteboard has changed. Look at it again" |

Turned down: letting absent pupils copy the board themselves (a teacher should look first), a title box, a choice of pupils, a post in the stream as well, a reminder.

**Not done, on purpose:** a pupil who later deletes their account stays in a picture that a teacher shared, as with a photo of a real whiteboard. The policy does not say that yet and a lawyer should see the wording.

### Round 6, 2026-12-23: missed calls, plain settings, and a call when Connect is closed

**Found by three fresh reviewers.** One tried to break round 5 (9 defects), one used it as a 68 year old who is called by family (12 findings), one looked at every screen as a designer (calendar, meetings and settings came out worst).

| Finding | What was done |
| --- | --- |
| A missed call led to "No conversations yet" | Calls have a place in Messages: in the list, and between the messages where they happened. The notification opens the conversation with that person |
| A hand in a breakout room was lost when the host changed rooms, and "Go to Room 1" put it down | Hands in rooms are kept by the server until someone deals with them, also once the host is in that room |
| A failed delete closed the box as if it had worked | It says so and stays |
| A cropped photo showed whole in the lesson's picture | Only the part that was kept is drawn |
| Typing "Grace" and pressing Save failed while her name was on the screen | One match is enough, and the page says who will be invited |
| Settings tabs were cut off on a phone, 14 email boxes and a Save button | A plain list that says how each thing is set. Switches that save themselves, only for what can happen to this person |
| 21 meetings started with one press filled the Meetings page | They fold into one line with "End them all". "Now" has only what people are in or what is due, "Coming up" has one column of days |
| Four overlapping meetings in a day could not be read | Never more than two side by side, then "3 more", which opens the list. Today is wider. What is before the opening hour stands in its own row |

**Text size.** Round 5 made every size follow the browser's letters, but few people know where to change those. Appearance now has Normal, Large and Larger. All screens of the app are checked at the largest on a phone.

**Debate: should a call reach someone when Connect is closed?** Three roles, separately, each with the code; the sceptic also with the web.

| Role | Position |
| --- | --- |
| Security | Yes with conditions: only the push services of real browsers, adults only, tied to the sign-in, a limit for each pair of people, nothing but a name, no message to the caller about it. Showed that under-18s can be called only by people from their classes, so family is not the case for them |
| Sceptic | Do not build "Ring this device": there is no ringing on the web, a closed browser on a computer often gets nothing, an iPhone needs Connect on its Home Screen. Accepts an alert with honest words. Named the words to avoid: "ring", "never miss", "always", "works when closed" |
| Architect and designer | Yes with conditions: sent after the answer to the caller, never through the email queue, every ending takes the alert off again. Checked that the test browser cannot reach a push service, so the tests play one |

**Decided:** a call alert, off until the server has its keys and the person turns it on. All of security's rules and the sceptic's wording. Written with Node's own cryptography instead of a new dependency; the example in the standard passes byte for byte. **Turned down:** message, class and reminder alerts; answering from the alert; asking on arrival; alerts for under-18s before the DPIA is updated.

**Not shown yet:** a real phone. Nothing here has gone through Google's or Apple's service, because that needs a server on the internet. Try a locked iPhone, an Android phone left overnight and a computer with the browser closed before telling anyone that it works.

### Round 7, 2026-12-23: the call on every screen, and work from start to finish

**Found by three fresh reviewers, 39 findings.** One tried to break round 6 (12 defects, all fixed), one judged the call as a designer on six screens (15 findings), one lived a week as a teacher and one of the pupils (12 worst moments).

| Finding | What was done |
| --- | --- |
| "End them all" on the Meetings page could end a meeting people had just come into | Only the meetings on the page, and only if nobody is in them when the button is pressed |
| A call that was replaced by a new one stayed "ringing" | It is a missed call. Ringing older than a minute is too |
| On a phone the call cut heads off, and the toolbar had more buttons than fit | Whole faces, square tiles on phones, and as many buttons as the letters leave room for. A call between two people has Mute, Stop video, Chat, More and End call |
| An assignment was announced before its worksheet was on it | Files, links and whiteboards are added first. Then "Assign", or "Save for later", and nobody in the class sees it until then |
| Homework on a whiteboard had no way back to the homework | "Done" goes back to it, where it can be turned in |
| Handed-in PDFs and photos had to be downloaded to be read | They open on the page, can be enlarged, and the whiteboard is there as a picture |
| Feedback could not point at anything | Comment, Tick and Pen on the page itself, see the debate |
| Home said "No meetings coming up" over work due tomorrow | With no meeting ahead, the most pressing work is what the page is about |
| Three classes were all called "Yea" (Year 10, Year 11, Year 9) | 10M, 11M, 9S |
| To let one pupil draw, everyone had to be let draw | "Let them draw" for a raised hand while the class watches, and Stop. In a call the board opens with the pen in hand |
| A tip explained how to join with a code to someone who had just done so | Tips leave out what the person has plainly done |

**Three gaps the security role found while judging the debate, closed first.** A picture erased from a whiteboard was still in what the server sent. The files and whiteboards of a student who had left the class could still be opened by its teachers. A PDF with huge pages could freeze the browser of whoever opened it.

**Debate: writing on a pupil's page.** Three roles, separately, with the code; the sceptic also with the web. Then one more turn on each other's points.

| Role | Position |
| --- | --- |
| Designer and architect | Reading on the page comes first, ink second. Marks are a layer of their own, never changes to the pupil's file, and belong to the version they were made on |
| Security | Yes with conditions: the three gaps first, what is not returned must never be selected for a pupil, saving stops the moment the pupil takes the work back, the download of your data holds only what was returned |
| Sceptic | No red pen. Numbered comments that are typed, because a mouse writes badly. Do not say "just like paper" |

**Decided:** all of the conditions. Comment, Tick, Pen, Rub out and Undo in green. The pupil gets "3 comments on your work" and a list under the page that a screen reader can read. **Turned down:** red ink, stamps and stickers, marks that change the file, live marking while the pupil still works, a grade counted from ticks.

**Checked:** by hand on a computer and a phone as teacher and pupil. The grading test types into the comment box after a tap on a phone, and fails if the page moves under the finger.

**Not shown yet:** marking with a real stylus on a real tablet.

### Round 8, 2026-12-23: a week at work

**Found by three fresh reviewers.** One tried to break round 7 (11 defects, all fixed), one worked a week in an office with it (12 worst moments), one judged the whole app as a designer (14 findings).

| Finding | What was done |
| --- | --- |
| A weekly meeting could not be moved or cancelled for one week, only for good | "Just one date" when editing, "Only Mon, Dec 28" when cancelling, and "Put it back". Calendar files say the same (RECURRENCE-ID, EXDATE) |
| After a new time for every week, the weeks before were gone from the calendar | The dates it was held on stay |
| Someone taken off the list read that the meeting was cancelled | "No longer invited. You do not need to come." |
| Every small change sent everyone an invitation again | Email only for a new time or a new name. The page says who got one, and says so when nobody did |
| "It was Mon, Dec 21" named the first week, not the one people had in mind | The next date |
| Notifications told times on the host's clock | The time itself is kept, and each reader sees their own clock. Emails too, for people with an account |
| Notes, plans and to-dos could not be found, past weeks neither | Search reads them, by the same rule as the notebook. "Earlier" lists each day someone was there |
| In a call nobody could see who was still missing | "Not here yet" for the host, one press tells them, and the link is at hand for everyone |
| Two people who had met in a planned meeting were strangers to Connect afterwards | A host and someone they asked, who then came, find each other by name. Adults only, blocks count |
| Nothing warned of a double booking | "You already have Physics club then" while the time is picked |
| Someone waiting at the door was only a notification | Home says who is waiting, and the button is Join |
| "Earlier" and "Coming up" said "you hosted" and "2 invited" | People by their colours and names, a line as long as the meeting, and the drawing for a meeting that left one |
| The meeting page after a meeting still wanted to start it | The whiteboard first and large, when it last met and with whom, and Start is quiet until it is time |
| A press on the menu showed nothing until the page came | The place lights up at once |
| Class tabs jumped up and down | The head has the same height on every tab |
| Pictures of wide whiteboards were specks | A small picture shows what was drawn last |
| On a phone, signing in was a bare form. On a computer two rings turned at once | The ring with people is in the corner of a phone too, and only it moves |
| One of the colours for people was the blue of buttons | Warm stone instead, and two more colours |

**Decided without a debate, because each only repairs a promise already made:** all of the above. Who is missing goes to the host alone, because the list has addresses. The email to people who are missing says nothing of who has an account. "People you know" grows only by pairs who already had each other's address. A review by a security role follows in round 9.

**Turned down:** showing who is already in a meeting before entering it (needs a security debate), free times of other people (a calendar tells a lot about someone), and motion between pages.

**Left for later:** answering an invitation in Connect ("I can't come"), every two weeks or monthly, an end date, correcting a note, sending what was agreed.

**Checked:** 520 unit tests. In the browser: meetings, classes, search, notes, calls, safety, access rules, accounts, whiteboards and accessibility on a computer, and the main pages on a phone.

### Round 9, 2026-12-23: "I can't come", and the first hour of someone who is 68

**Reviewed by.** One tester who tried to break round 8 (14 defects, 13 proved), and one reviewer who lived the first hour of Joseph, 68, on a phone: an invitation from his daughter, a call, a whiteboard with his grandson (14 worst moments). When the round was built, another tester attacked it (9 defects, all proved). All of these are fixed.

**Debate: answering an invitation.** A designer who also spoke for the architecture, and a security engineer who was also the sceptic, with sources.

| Proposal | Challenge | Outcome |
| --- | --- | --- |
| Yes, maybe and no, as in other calendars | Research on meetings found that about 40% of people who accepted were not there. A list of "yes" is a promise nobody keeps, and "maybe" helps nobody plan | One answer only: "I can't come". Silence is not a no |
| A reason with it | It asks for an excuse, and an excuse may be about health or family | No reason. There is a message box for people who want to say more |
| Everyone sees who comes | A child or an employee is then judged by people who are not the host | Only the host sees it, also not a co-host |
| An email to the host for each answer | Google added a switch to stop exactly those emails in August 2026 | One quiet line in Connect, no email |
| A link in the email that answers at one press | Security scanners open every link in a mail and would answer for people | The link opens a page. Only the button on it answers |
| Hide it when one blocked the other | Hiding it tells the host about the block, and so does showing nothing new | What was said before the block stays, what is said after it is not shown |
| Keep the answer when the time moves | "I can't on Tuesday at 10" says nothing about Thursday | It is dropped, and the email about the new time says "please say so again" |

**The first hour, what was found and done.**

| Finding | What was done |
| --- | --- |
| Joseph pressed "Call back" too early. He stood on "Call ended", and his daughter's next call did not ring there | It rings on the pages before and after a call too |
| Back on the phone threw him out of the call | It closes what is open first, then asks "End the call?" |
| A guest saw a camera picture, and the box for the name was below the edge | The name comes first |
| Reload emptied the form for a meeting | Forms for a new meeting, class and assignment are kept in the tab, by person, without the passcode, and forgotten when sent |
| "auq-xkdm-anv" cannot be said on the phone | Each letter with a word. Typing it back works with spaces and full stops, "This has 9 letters. A meeting code has 10" says what is wrong, and what was typed stays |
| He wrote "Sundy" and found no way to correct it | "Take back" stands beside his newest message, and puts the words back in the box. Editing was not built: the other person may have read it |
| Choosing a colour covered half the whiteboard with twelve settings | A phone shows five colours and three thicknesses, finger size, and closes when one is chosen |
| 5:00 in the date field was in the morning | "Sunday, December 27, at 5:00 in the afternoon" stands below it |
| He moved every Sunday when he meant one | It says so before saving, names what would be lost, and leads to "Move just one date" |
| Without internet he read "Something went wrong" | "You have no internet right now", and it goes on by itself |

**Turned down for now:** an icon "Call Anna" on the phone's home screen (needs a real phone to try), and a family drawing that waits on Home (sharing without a meeting needs its own debate).

**Checked:** 531 unit tests. In the browser, on a computer: the new first-hour suite, meetings, calls, direct calls, messages, whiteboards, search, notes, classes, assignments, grading, alerts, accounts. On a phone: the first hour, calls, messages, meetings. GitHub has started no checks since 15:37 UTC because of a limit on the account, so all of this ran in the build container.

### Round 10, 2026-12-23: one consistent look, and never late

**Reviewed by.** A strict designer who measured 38 screens on a computer and a phone.

| Finding | What was done |
| --- | --- |
| In a class, one stray press on small grey text removed a child, without a question | One menu for each person. Removing asks first and says what it means. The same for materials |
| The right edge of the page jumped from tab to tab: six widths | Two: the full page for lists of meetings, classes and whiteboards, and 42rem for everything that is read or filled in |
| Five of seven pupils had the same colour | Every colour also comes the other way round, dark with light letters: sixteen looks |
| Overlapping circles cut the initials: "MC" read "MO" | They stand beside each other |
| "Start class meeting" was the loudest thing on every tab | On Stream only. On the other tabs it steps back for what the tab is about |
| Titles in the calendar were cut | Two lines, and days with nothing on them give their room to the others |
| Work in a class: only the title could be pressed, and what waits for a grade was not said | The whole row, with "1 to grade" |
| Selects looked unfinished, hints in fields were too pale, buttons had four heights | Our own arrow, darker hints, and 44 pixels at least |
| Columns of the gradebook, the join page and class tabs stood off their grid | Aligned |

**Debate: "Your day, always beside you".** The designer's one idea for the whole app: the day line from Home in the sidebar of every page, with a sentence such as "Physics club in 40 minutes". Argued in two rounds by an architect who has to run it, and a sceptic who spoke for a 68 year old father, a teacher who shares the screen, and somebody who only writes messages.

- "Meeting with Leo's parents" would stand on the wall of the classroom. Hiding it while sharing only works for shares in our own calls, not for a projector, and a setting is forgotten. **The title went.**
- A countdown pushes, a time does not. **The countdown went.**
- Asking for it every few seconds for everybody costs too much for something that is on twice a day. **The all-day version went.**
- What remained is a door and not a decoration: from ten minutes before until a quarter of an hour after, "Meeting at 3:00 PM" and Join, on every page. Nothing at any other time. The designer is overruled, and the day line stays on Home.

**Decided while building.** It has its own request, seldom and in time, that answers with times and codes only. It is gone when the person went in, said that they cannot come, or was sent away. It is not taken away while somebody has the keyboard on it. For under-18s the rule of Home applies: nobody outside their classes puts something in front of them.

**From the website thread:** a screen reader said "Unmute, pressed", which says two things. Buttons whose name changes no longer say "pressed".

**Checked:** 536 unit tests. In the browser: the new suite for the Join button on a computer and a phone, accessibility of every page, access rules, safety, calls, breakout rooms, lessons, classes, assignments, grading, messages, meetings, speed.

## Security and admin

### Round 1, 2026-12-23: closing the holes

**Audit.** Four reviewers with separate jobs (sign-in and sessions, permissions, reliability, Admin design) read the code, and where they could, attacked a local copy. The structure was sound: every page and action checks who is asking. The gaps were in what happens between checks: parallel requests, access that outlives the permission behind it, and paths around the front door.

**What an attacker could do before this round**

| Finding | Now |
| --- | --- |
| Send a `next-router-prefetch` header and skip the proxy, and with it the security headers and the Admin address allowlist | The proxy runs for every page request |
| A paused person could finish onboarding again and become active | Onboarding refuses anyone who is not waiting for it, checked in the same database statement that writes |
| Guess sign-in and Admin codes without limit by asking for new ones, or race the counter with parallel requests | Tries are counted before they are checked, in one database statement, for each address and network |
| Lock someone out of sign-in by requesting codes for their address, or replace the code they were about to type | Limits count the network asking, a browser used before has its own allowance, and asking again sends the same code while it lasts |
| Fake `X-Forwarded-For` to get a fresh allowance on every request | The address is read from the right, past our own proxy only (`TRUSTED_PROXY_COUNT`) |
| Call sign-in endpoints we never use, for example to rename an account without our checks | Only the endpoints Connect uses exist |
| Learn who is staff, who has an account or who is under 18 from different error messages | One answer for every refusal |
| Keep co-host powers after losing the teacher role, and stay in the class call after being removed | Roles are worked out from the class on every request. Removal deletes the place, ends the call connection and closes the boards |
| Keep a whiteboard or call open after being paused | Both are closed at once, and checked again every minute |
| Un-pausing a 12-year-old counted as a parent's approval | They go back to waiting for the parent |
| Cancel a deletion that staff had started | Only staff can stop it |
| Change homework on a whiteboard after handing it in | Read-only until the work is taken back |
| Send any amount of data to a JSON route, or thousands of invitation emails | Bodies are cut off while reading. Invitations are counted by recipient |
| A database restart stopped the whiteboard server | Lost connections are logged and replaced |

**Debate.** The plan went to an architect, a security engineer, a designer and a skeptic before any code.

| Proposal | Challenge | Outcome |
| --- | --- | --- |
| End access by adding a "disconnect" call wherever access is removed | Architect: someone will forget one, and a lost request leaves the person in | Both: the call for speed, and a check every minute that compares who is connected with who may be |
| Very short media passes and a new room after each removal | Skeptic: it breaks reconnecting on weak school wifi, for everyone, to stop one person | Rejected |
| Hash-chained audit log | Security: whoever can rewrite the rows can rewrite the chain; it impresses and protects nothing here | Dropped |
| Recovery codes for Admin | Skeptic: one owner, one more secret to lose; the server already has `admin:invite-owner --force` | Dropped, belongs in the runbook |
| Passkeys now | Security: they are tied to the web address, and Connect does not have its permanent one | Wait for the domain |
| Redis for limits | Architect: one more service on a free server for counters Postgres handles in one statement | Postgres table `rate_bucket` |
| Remember roles when people join a call | Security: that is how removed teachers kept their powers | Only a co-host the host picked by hand is stored |

**Checked.** New unit tests for roles, account states, addresses, body limits and the whiteboard server. `e2e/hardening.spec.ts` replays the attacks against the running app, including a real call where only the database says someone was removed.

**A fresh reviewer then attacked the result** and found eleven more problems, reproducing most of them. Three claims in the first version of this log were wrong because of them, and are true only now.

| Finding | Now |
| --- | --- |
| The minute check looked only at a person's place in the call, so people stayed in calls of archived classes, and a deleted class's call carried on where nobody could reach it | One rule for "is this meeting open" is used for joining, boards and the check. Deleted meetings are remembered for an hour and their rooms closed |
| Joining and being removed at the same moment could leave the removed person in | The place is checked again after it is taken (0 of 60 rounds, was 3 of 60) |
| Strangers on several networks could still use up all of someone's sign-in codes for the hour | A browser that has signed in as that person before has its own allowance. The same for Admin. An IPv6 connection counts as one network |
| Nobody, staff included, could stop a deletion that staff had started | "Keep the account" in Admin, with a reason, in the audit log |
| A friend with the link could change handed-in homework, and a student who left the class lost control of their own board | Locked for everyone while it is handed in, free again when it can no longer be taken back |
| A teacher who handed over a class kept its meeting whiteboard | It moves to the new owner |
| Fixing the time of a 200-person meeting twice in a day hit the invitation limit | Only new people count; one meeting can be changed 20 times a day |
| Two tabs could tell someone they had been removed when they had not | The answer comes from what the database says |
| One failing job stopped the ones after it, the access check included | Each job runs on its own |

**Left open on purpose**

- Someone can still use up the five tries on a code for an address they know, so that person has to ask for a new one. Someone new to Connect, or on a new device, can still be kept waiting up to an hour by a determined stranger on many networks. Tying codes to the browser would stop it, and would stop people reading the code on their phone and typing it on another device from a fresh page. To be weighed again with passkeys.
- For the owner: may adults send meeting invitations by email to people under 18 they share no class with? Today they can, as in every calendar. Messages and calls between them are blocked.

### Round 2: keep working when something breaks

**What we found first.** Every email was sent inside the request that caused it, and forgotten if the mail server did not answer: a 200-person invitation could take minutes, and a restart in the middle lost the rest. Alerts were marked as told before they were sent. A failed `pg_dump` was compressed and kept as a good backup. There was no error page at all, only the framework's blank one, and nobody would have known that people saw it. A database password with a "/" in it, which our own instructions could produce, stopped the app from starting.

**Debate**

| Question | For and against | Decision |
| --- | --- | --- |
| A queue service (Redis, or a hosted one) for email | Architect: another service to run, back up and pay for, for a few hundred emails a day | One Postgres table |
| Put sign-in codes in the queue as well | Skeptic: someone is looking at the screen. Security: it would store codes | Sent directly, only the outcome is recorded |
| What to do at Gmail's 500 emails a day | Skeptic: one big school invitation would lock everyone out of sign-in until tomorrow | Other email stops at 80 percent of the day |
| Keep the sent emails, to answer "did it arrive?" | Security: a copy of everything people wrote to each other | Kind and time only, for 7 days |
| Trust that the backup works | Skeptic: a backup nobody has restored is a hope | A test restore every week, with an alert |
| Send error details to an outside service | Security: messages can hold names and links, and it is one more company to name in the policy | Our own count, by route and class |

**Checked.** `e2e/email.spec.ts` starts its own copy of the app with a mail server that refuses, stalls and runs out of quota. The backup script ran against a real Postgres with a wrong password and with a damaged schema. The whole production setup was built and started in Docker, which showed one more mistake: the first backup ran before the tables existed, so a new server would have had an empty copy for its first day. It now waits.

**A fresh reviewer then attacked the result** and proved ten problems. We replayed the reviewer's scripts after fixing them.

| Finding | Now |
| --- | --- |
| Failed tries used up the daily email limit: after a two-hour outage nothing went out for most of a day | The limit counts what was really sent |
| The limit started afresh at a fixed time, so twice as much could go out around it | Any 24 hours, as mail providers count |
| Backups could not be copied off the server by the person our own steps name | They belong to that user, and nobody else can read them |
| The "backups are late" alert closed itself after 14 days, and never opened when backups had never worked | The last good result is kept, and a server that should have backups says so when it has none |
| Two mistyped addresses raised "Email is not going out" | A bad address says nothing about email |
| When the provider refuses our own sender, every waiting email was thrown away | It is kept until the setting is right |
| A mail server that confirms slowly got the same email every hour for three days | Two minutes of patience, the same message number on each try, three tries at most |
| "Cancelled" could arrive before the invitation it cancels | A newer email about a meeting replaces the waiting one |
| A test restore that could not start told nobody | It is recorded as failed, and a missing one is noticed |
| A stopped copy stayed on the disk for good, and the restore steps would send old email again | Removed at the next run; the runbook says what to do |

### Round 3: an Admin that says what needs you

**What we found first.** The old first page was eight totals. An owner opening it on a phone at night learned how many accounts exist, not whether anything was wrong. Acting on a report meant opening another page and losing sight of the report. "Close" recorded nothing: not what was decided, or why. Erasing an account also erased every report about it. Nothing in the product used the feature flags page. Tables scrolled sideways on a phone, and about 20 audit events showed as codes.

**Research**

- [Moderators' work on Reddit](https://arxiv.org/html/2509.07314v2): 84 percent leave the queue to find context, and items that vanish after the first action break cases that need two. So evidence, history and actions are in one place, and a decided case stays where it was.
- [What a dashboard should show](https://dev.to/miran969/the-dashboard-should-show-what-needs-attention-not-everything-545p): open items first, ordered by urgency, and not everything in red.
- [Google's monitoring chapter](https://sre.google/sre-book/monitoring-distributed-systems/): every alert should ask for an action. Each of ours now says which.

**Debate**

| Question | For and against | Decision |
| --- | --- | --- |
| Tiles and charts on the first page | Designer: what every generated dashboard looks like. Skeptic: no number there changes what the owner does next | One sentence, then a list of things to do. Totals moved to Usage |
| A status light for each service | Skeptic: green when nobody checked is a lie | A line for the last 24 hours, with dots where nothing was checked |
| Keep feature flags | Architect: built and tested. Skeptic: nothing reads them, so every switch on that page is a dead button | Page removed, code and tables kept |
| Let staff turn anything off | Security: each switch is a way to break the product | Two: new accounts, and guests in meetings. Both need a reason |
| Ask for the authenticator code to pause something | Security: it is needed in a hurry and is easily undone | No, reason only |
| "Mark as handled" for a service that is down | Skeptic: then Admin says that all is well while calls do not work | Not offered. It clears when the service is back |

**A fresh reviewer then read the result** and found twelve problems. All are changed.

| Finding | Now |
| --- | --- |
| "Nothing needs you" could be wrong: the page trusted a job that does not check the services | It trusts only the check itself, and says so when that stops or fails |
| A scheduled or class meeting that staff ended could be opened again seconds later | The link stays shut for 24 hours, for the host too |
| Guests who had left could come back while guests were paused | Only someone in the call at that moment counts |
| A handled alert came back five minutes later and was emailed again | It stays handled while it is the same event |
| The page that refreshes itself kept Admin signed in all day | It stops after ten minutes without use |
| Security listed devices that were already signed out | The same rule decides both |
| A second report about a paused person could only be closed as "no action" | "Keep paused" |
| A wrong decision could not be taken back | "Take back this decision", in the audit log |
| Five hundred older reports could hide a child's | Urgent reports are loaded on their own |
| A slow video server held up the whole page | Three seconds, then "unknown" |
| Signing up with Google while paused ended on a bare error page | Back to the sign-in page, with the reason |
| "Fine, but unchecked", and a heading that screen readers did not see as one | Reworded, and a real heading |

The website thread checked its own security claims against the code and found three more: staff could see whole call codes, which are also the way in; a test that would have let a meeting title through; and opening the people list or the reports left no trace. All three are closed.

**Left open on purpose.** A host whose call was ended can start another one. Pausing the account is the answer to that, and the page says so.

### Round 4: attack what the app track built, and what arrives all at once

**How.** Both branches were joined in a separate copy with its own database, and attacked with real accounts through the real addresses.

**Found in the new app features** (sent to that track, fixed there):

| Finding | Shown by |
| --- | --- |
| Meeting notes: someone who came a month ago and came back today could read every day in between | Replay: the secret note of a day they missed was returned |
| Asking to join again made a person's earlier notes disappear, for good once the host ended the meeting | Replay: 200, then 404 |
| A co-host could delete entries of days they may not read | Reading the code |
| Two addresses had no limit | 300 writes in 1.4 seconds |
| Work could change in the moment it was handed in | Reading the code |

Search, invites by name (addresses stay hidden both ways), private drafts and board copies held.

**Found in our own code:**

| Finding | Before | Now |
| --- | --- | --- |
| Zero character in any text | Error page, and enough of them would send the owner an alert | Dropped, saved normally |
| Files sent at the same moment | Each counted the same free space, so the 500 MB limit could be passed | Two of four fit, two are refused, as they should be |
| "Download my data" | The whole account in memory several times over, and requests sent together all passed the limit | A 400 MB account adds about 300 MB at the peak and finishes in 6 seconds here; the second request is refused |
| A report from a child | Waited until the owner opened Admin | Emailed within about 5 minutes, without names or content |

**Debate: how to tell the owner about reports.** Three ways were weighed. An alert for each report could be used to flood the owner. An alert on the Today page would show the same thing twice, because reports are already there. Chosen: an email only, at most one an hour for reports to read first and one a day for the rest. A report that had to wait is sent when its turn comes.

**Fresh review.** A reviewer who had not seen the work traced both branches and reported nine points. The most serious are in the app track and were sent there: the yearly clean-up would delete a weekly meeting that is still used, and someone taken off the guest list could still read its notes. In our own code: a file whose second saving step failed stayed invisible and used up space for good. The hourly clean-up now removes files that belong to nothing after a day. The zero character is also dropped when a request is read, so text that is compared later matches what was stored.

### Round 5: a school's worth of people

**How.** A copy of both branches with 20,000 people, 500 classes of 200, 800,000 pieces of work, 1 million messages and 100,000 meetings. Every main page was opened five times as a teacher, a student and the owner, and the database wrote down each slow question.

| Finding | Before | Now |
| --- | --- | --- |
| Home and Meetings counted the invitations of every meeting in the database, because Prisma turns `_count` on a relation into a count of the whole table | 0.7 seconds, growing with every meeting anyone makes | 0.04 to 0.13 seconds |
| A class page sent 100 posts with all their comments, and older posts could not be reached at all | 1.6 MB | 0.4 MB, 25 posts at a time |
| Under a post with more than 200 comments, new ones did not show | Newest hidden | Newest shown |
| The list of handed-in work loaded every student's whole answer | All answers | Only what the list shows |
| Admin, Reports: one page with every case | 36,000 pixels tall with 40 people reported | Ten people on a page, three reports for each and the rest folded, a child's report never folded |
| Drawing a small picture of a very big whiteboard stops the server | 0.36 seconds for everyone, each time | Sent to the app track |

The first four are in files of the app track and were handed over as a tested patch. **Rule for later:** no `_count` on relations in lists. Ask `groupBy` about the rows on the page.

**Many people at once.** An open tab asks for news about every 4 seconds, so 500 active people are about 125 requests a second. At 200 a second this machine (4 cores, shared with the database and the test itself) answered in 13 milliseconds in the middle and under 0.26 for nearly all, with none failing. Memory rose to 1.9 GB under a mix of heavy pages and stayed there; the server has 3 GB. The free Oracle server has half the cores, so expect fewer: measure there before inviting a whole school. Video goes through LiveKit and was not part of this test.

**Checked and left alone.** Admin counts over whole tables take 0.1 to 0.8 seconds with this much data. Only the owner opens those pages. The gradebook of 200 students and 40 assignments is 3.5 MB and opens in 0.16 seconds here.

### Round 6: lose the server, and bring everything back

**Practised, not read.** A copy of the production database was filled, backed up, changed and then restored by following the runbook word for word. Found: a half-loaded backup could go live, erased accounts came back unless someone remembered a list by hand, no step told the owner to keep `deploy/.env` (without it the Admin authenticator is dead), and nothing covered a lost server or a lost phone.

**First version, then picked apart.** The script carried erasures, pauses and sign-outs. A fresh reviewer broke it in ten ways, each checked in a container. The worst: a damaged current database, the main reason to restore, stopped the script; a crash between two renames could put an empty database live; a child approved by a parent since the backup would have been erased; blocks, paused features, removed staff and a replaced authenticator quietly came back.

**Decided:** content goes back to the backup, decisions stay. Everything about safety, access and consent is read from the database being replaced, table by table, in one transaction, and what cannot be read is named and treated on the safe side.

**Found by the test, not by eye:** `echo "\copy"` stops printing in one shell and works in another, so nothing was carried over and no error appeared. The test now checks each kind of decision after a real restore.

**Checked:** the whole script in the production image (`postgres:17-alpine`) with a table damaged on disk; the test covers restore, undo, a damaged database, the owner's sign-in after a restore, and a new authenticator after a lost secret.

**From the app track:** Safari loads no styles on plain http because of `upgrade-insecure-requests`. Now sent only when the address is https.

### Round 7: features that look finished

**Attacked again.** Two fresh attackers, one without an account and one as student, removed co-teacher and stranger, on the code of both tracks together. Neither got in anywhere. The first one found something else: a meeting with a passcode let nobody in but the host, and had done so since calls were built. The test stopped at the button before going in.

**So a third agent walked about 40 features to their last step,** with two or three people at once, and looked at the effect instead of the screen. Most work. Eight did not, and six of those had one cause.

**The cause (D-056).** One meeting row serves every Monday of a weekly meeting and every lesson of a class, and what a host decided in one call stayed for ever. A student removed once was banned from all later lessons. A lock from last week kept people out this week. "Everyone waits in the lobby" stopped working after the first time. And opening breakout rooms in a locked meeting threw everyone out.

| Question | Views | Decided |
| --- | --- | --- |
| When is a call over, if nobody presses End? | When the last person leaves; after a gap | After 15 minutes with nobody there. A shorter gap would forget a class during a network failure |
| Someone removed last week | Security: stays out. Teacher: a lesson is not a ban | They wait in the lobby until the host lets them in, whatever the settings, and see nothing of the meeting until then |
| Who may pass a lock? | Nobody; people let in already | People already let in. A lock is about new people |

**Reviewed before handing over.** Seven findings, all fixed: the notes opened again for someone removed, leaving the class and joining again was a way around asking first, a person who was denied could copy a board from the day they were kept out, and opening an old link moved the date of everyone's past meeting to today.

**Also fixed:** people hear when a meeting moves or is cancelled, students hear the answer to their request to join a class, the deletion notice is on every page, the invitation says that a passcode is needed, and names with accents open correctly in Excel.

**Where it is.** The passcode fix is on this branch. The rest builds on the app track's new call code and was handed to it as a patch.

**Learned:** a test that ends on "the button is there" proves nothing about the button.

### Round 8: Admin, seen for the first time

**How:** a fresh agent played the owner and did ten jobs in the running app, on a laptop and a phone: a child's report and a change of mind, a parent who asks what we have on their son, strangers in calls, "no code arrives", "what did I do last Tuesday", a lost laptop.

**Worst finding:** pausing someone, taking it back and closing the report left the person paused, and the page said "Closed without action". The owner would have believed it was fixed.

**Debate (security engineer against skeptic):**
- *Backup codes.* The engineer wanted eight printed codes that replace only the emailed code, so the owner can act while email is down. The skeptic pointed at the server command, which already signs in without email. Decided: no codes. The runbook now names that case.
- *A line of weekly active people.* The skeptic checked: there is no data for it, and collecting it needs a policy change. Dropped. This month beside last month instead.
- *What staff may see about one person.* The first idea was counts of classes and messages, to answer a parent. The policy says staff never see those. Dropped for a text to copy that tells people how to download everything themselves.
- *Optional reason.* Only for pausing a feature, where seconds matter. Accounts and calls still need one.

**Also changed:** last emails on an account page, emails to people about what staff did to their account, an Admin page for addresses that do not exist (it was the public one with "Start free"), sign-in with "Send a new code", first setup on the phone itself, half as long lists on a phone.

**Taken apart again by a new reviewer (12 findings, all fixed):** the worst was mine. A hidden field called `action` hides the form's own `action`, so on a slow phone a press on "Pause account" before the page had finished loading was lost without a word. There is now a test with slowed-down scripts. Also: undoing one decision could overrule a later one, news about a pause could replace a waiting email about a deletion, and 31 February or a damaged cookie broke the audit log.

### Round 9: a new version in the middle of a lesson

**Question.** Security fixes only help when the owner dares to put them online. What do people in a lesson go through when that happens?

**Traced in the code of Next.js, then argued with a skeptic.** The first plan kept old script files in a folder that Caddy serves, and had a page saying "Connect was updated". The skeptic read the code behind it and found worse: closing a tip in a call loaded the page again (call and recording gone), a failed database change blocked every later update, and an edited Caddyfile was never read because one file was mounted instead of its folder. Two parts of the plan were dropped, eight were added. The decision is D-060.

**Rehearsed twice.** In a browser: a call, a half-filled form, a whiteboard and an unposted text, with everything restarted under them (`e2e/update.spec.ts`). On a complete local copy of the server in Docker: an update that works, going back, a database change that fails, and a version that does not start.

**What the rehearsal found that reading did not.**

- The whiteboard promised "Changes will be sent when you reconnect", and lost them when its server was back a moment before the app. Any short network problem could do the same, not only an update.
- A database change that failed half way left its first half behind. Prisma does not undo it, although I had written that it did.
- The backup step in the first `update.sh` could not start at all.
- The image carried 165 MB of build cache.

**Taken apart by a new reviewer (12 findings, all but two fixed).** It ran the update script with a pretend Docker and cut it off at every step. Closing the window while the new version was being checked left it online unchecked, and the next run said "already online". The work now runs by itself, notes where it came from, allows one run at a time, and the version in use changes its name only at the switch.

The other half was about people, and older than this round. Pages that refresh by themselves could load again over a half-written report about abuse: they now wait for as long as someone is filling something in (`src/lib/unfinished.ts`). A host's "Remove" or "Lock" could fail in silence, a ringing call that could not be answered was gone, and one failed question threw people out of the lobby.

**Left as it is:** someone who is made a viewer while they are offline loses what they drew in that time, because they may no longer change the board.

### Round 10: would you know that something is broken for people?

**Question.** Everything so far tells the owner what our own server sees. What if Connect does not work in one browser?

**What others do.** Sentry and its like send the message, the address and the steps before the error to another company, and offer switches to take things out again. For a product used by 12-year-olds that is the wrong way round: decide what goes in, and let nothing else through.

**Argued.** The architect wanted the full trace, the skeptic wanted nothing at all ("a list nobody can act on"). What settled it was a question for each field: what would the owner do with it? The kind of page, the type of error, our line of code and the browser each lead to a next step. The message and the person do not. The security engineer added that everyone can send a report, so the list must stay useful while somebody is lying to it: fixed lists, limits per network, an alert that one network cannot raise. The decision is D-061.

**The best find of the debate:** the worst failures throw no error at all. A call where nobody hears anything looks perfect to the server and to the browser. Those are now looked for by name.

**Taken apart by a new reviewer (10 findings).** The first version would have cried wolf: every update counted as a fault, and the runbook then said to undo the update. A lost connection was ignored only in Chrome, because Safari and Firefox use other words. A silent call was missed after all when the connection stood but no sound came through. The alert did not say what was broken. All of it is changed; a fault that only one school has still raises no alert, on purpose.

**Found by reading what the tests had reported:** hanging up before a call has started counted as a failed call. The reports of a test run are now worth reading for themselves: nothing should be in them that no test broke on purpose.

### Round 11: can someone get around a block, a removal or a report?

**Question.** Not "is there a button", but "does it hold against somebody who wants to get past it", with a 12-year-old on the other side.

**Attacked first.** Two reviewers worked on a running copy, one as a removed student and one as a blocked adult. 13 ways through, each done for real: rejoining with the class code, a co-teacher's old invitation, words in a class name sent as an invitation, renaming a meeting to write to a child who had left, whiteboard links, the room of an old call, 50 saved versions that push out the owner's own, a display name with line breaks in emails, the invited address shown to the wrong person, a parent address with a plus sign, a second birthday, a call that went on after the device was signed out, and nothing at all to report somebody with inside a call.

**Argued.** The child-safety lead wanted a block to separate two people everywhere, classes too. The skeptic turned that around: then any pupil can take another one out of a lesson. Settled: private ways close, shared rooms stay, and the teacher removes people there. The privacy analyst wanted deleted messages to stay deleted; the child-safety lead said deleting is the first thing a groomer does. Settled for now: the report shows that something was deleted and when, not what. Keeping the words is for the owner and a lawyer (D-OPEN-18). All agreed that nobody is told about a block, which meant one sentence for every refusal, also the harmless ones. The decision is D-063.

**Attacked again (14 findings, all shown on the running app).** The worst were ways that the first version had not thought of as private: the child's own weekly meeting, where the blocked adult still walked in and left a note, and titles and names, which can be changed after the block and turn up in lists. One finding was the opposite: a pupil who blocks a teacher silently stopped hearing about homework. And the new page itself had a trap: Enter in the search field sent a report about whoever was chosen. What stays open is said in D-063: in a shared class, a careful person can work out that they are blocked.

**Found while testing.** A form that had just pointed out a mistake ignored the next press if it came quickly. That was in every form in the app.

### Round 12: what does a parent get after saying yes?

**Question.** Connect lets 12-year-olds in with a parent's yes. What happens after that? Nothing did: one press, no way to look, no way back, and pressing "No" on a question that reached the wrong mailbox deleted a stranger's child's account.

**Read first.** The US children's privacy rule (16 CFR 312.4 to 312.6): what a parent must be told, that they can refuse and have data deleted, and that a yes by email alone is meant for services that do not show a child's words to others. Discord's Family Center: parents see names, never contents, and the teenager is told what is shared.

**Argued.** The children's safety lead wanted the names of people a child writes to. The privacy analyst: a child who writes to a teacher about trouble at home would be seen doing it by the person at home. The security engineer: whatever the page shows, whoever gets into the parent's mailbox sees too. Settled: the page controls the permission and does not watch, and the child reads the same list. The analyst also said that 12-year-olds should wait for a lawyer; that changes a decision of the owner's (D-012), so it is a question (D-OPEN-21) and a line in the go-live list.

**Attacked.** 15 findings, most done for real on a running copy. Nobody got in as another parent and nobody stayed in after a withdrawal. But a feared parent could press "take back" and nobody could stop the erasure; two answers in two tabs left an account that nobody could save; staff ending a pause could half cancel a withdrawal; a mistyped address could erase months of work at once; turning 13 while waiting helped nobody; and a friend of the same age could say yes. All of these are closed, with a test for each that can be played in a browser.

**Found by our own tests.** The first version of the waiting page never said that it was waiting: "not replaced" in the database leaves out what is empty.

**Left.** A child with a second mailbox can still be their own parent. No email can rule that out.

### Round 13: the app's newest features, read as an attacker

The app thread asked for four things to be attacked: "who is missing" emails, busy times, dates of repeating meetings and search in notes. Read line by line, with the running app beside it.

**Held.** Search asks the notebook itself which days someone may read. Busy times are only the person's own. The list of who is missing goes to the host alone, does not show who has an account before they came, and counts people who blocked the host as if they had been told.

**Did not hold.**
- Email. Every limit was for one meeting, and the day's email is shared by all of Connect. Two meetings with 200 people each and 20 changes a day are 8,000 emails, where a free mailbox sends 500. One person could have silenced everybody's reminders and invitations (sign-in codes have their own reserve). Now one person's meetings can send 600 such emails a day, over all meetings, then changes wait until tomorrow. Cancelling always works.
- Someone the host had sent away, or refused at the door, was "missing" and got the friendly email to come back. Accounts that are paused or waiting for a parent did too.

**Turned down.** Refusing a change before counting whether it sends any email: fixing a spelling mistake in a big meeting would use up the day. The count is taken afterwards, so the last change may go over.
