# Autonomous log

What was debated, decided, built and checked during the unattended work that started on 2026-12-23. Each track keeps its own heading.

## Website

### Round 1 (2026-12-23)

**Audit.** Three separate reviews of the live site:

- Critic: "tidy, but it reads as a SaaS template with stock footage". Dead controls in the centrepiece, "Pause" that did not pause everything, claims the product does not back (reactions, barking), and nothing that could only be Connect.
- Designer: the product sat below the fold, 2,300 px of scroll story carried three sentences, the same seven faces were recycled in four places.
- Architect: fast already (first paint 0.2 s on desktop, 1.8 s on a slow phone, 162 KB of script). Real defects: focus lost when pinning, blank story without JavaScript, a switch invisible in high contrast, no link previews, robots or sitemap.

**Research.** What current flagship sites share: a working product in the hero rather than a picture of it (Linear, Amplitude), messages that change with the visitor's team (Figma), and motion that explains instead of decorating. Scroll-driven CSS became available in every major browser in October 2026, but we chose step changes: they read as an app changing view and never stop half way. Sources: [SaaSFrame](https://www.saasframe.io/blog/10-saas-landing-page-trends-for-2026-with-real-examples), [Department of Product](https://departmentofproduct.substack.com/p/deep-homepage-ux-explored), [InfoQ](https://infoq.com/news/2026/12/firefox-159-scroll-animations).

**Debate.** Proposal: one lesson whose drawing travels from call to board to homework to feedback.

| Question                                 | For                                        | Against                                                                           | Outcome                                                                              |
| ---------------------------------------- | ------------------------------------------ | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Fractions in the hero                    | Instantly understood, one tap completes it | Says "schools only" to a team lead or a grandparent                               | Family call first, with Team and Class one tap away and the same circle in all three |
| Visitor's own camera in the empty seat   | The moment people would remember           | A blocked prompt would also block their first real call; children visit this page | No camera                                                                            |
| Replay of every pen stroke               | Lovely to play with                        | The product keeps versions, not strokes                                           | Three versions, like the app                                                         |
| A mark for the answer                    | Closes the loop                            | Suggests Connect marks work by itself                                             | A comment that describes the board, labelled as a sample                             |
| "50 people", "nobody walks in uninvited" | Strong lines                               | Not measured; hosts can switch the lobby off                                      | Reworded or moved to stated goals                                                    |

**Built.** D-044.

**Checked.** Website and landing suites on desktop and phone, accessibility scan of every page, 320 px width, no JavaScript, reduced motion, script budget (167 KB of 220 KB).

### Round 2 (2026-12-23)

**Reviewed by three fresh agents** (a designer on craft, a first-time visitor who checked every claim, an engineer trying to break it). What they found and what changed:

- **Broken.** A finger could not draw with the pen: the page scrolled instead. After a fast jump the stage could show the wrong step. Turning in, and moving between the two sides of the lobby, dropped keyboard focus. The 404 page had lost its header button style. All fixed, each with a test except the 404 style.
- **Overstated.** There is no speaker check, staff "cannot look in" was broader than the console it describes, guests are not age checked, the lobby can be turned off, captions and blur depend on the browser, phones cannot share a screen, and uploads are not scanned for viruses. The pages now say so.
- **Flat.** Old parts now leave as new ones arrive, so the board never crosses an empty frame. Bigger step headings. The homework card fits its content. The closing board is the largest on the page and can be drawn on. The Features page shows its samples before its lists. The small print went from seven rows to five.
- **New.** Pen drawings beside the titles of Help, Contact, Security and Status, in the same hand as the home page. Screens from 1600 px wide get a larger layout.

**Decided against.** One long pen line drawn by scrolling down the page (seen on many sites, and it would compete with the board). Three columns when the guest arrives in the lobby (tried it: it cut Grandma in half).

**Still open.** A board from a meeting cannot be handed in yet, only one made for the assignment. The app track has been asked for "use one of my boards". The app track has since built it, so its pull request must be merged before this page goes online. The About photo is 1,200 px wide and a little soft on sharp screens; a larger original could not be downloaded.

**Checked.** Landing and website suites on desktop and phone: 132 passed before the new tests, and the new tests pass (7, with 2 skipped where they do not apply).

### Round 3 (2026-12-23)

**Debate.** A designer was asked what is still weakest and whether phones should get a pinned stage. A sceptic was asked whether the drawing should follow the visitor into a new account.

| Question                               | Position                                                                                                                                                        | Outcome                                                                                                                                   |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Pin the stage on phones                | Designer first said yes, then argued against it: the call is taller than a small phone and a pinned pen traps scrolling                                         | Pin only the board. It is live in the call, shrinks and becomes a picture once the steps begin, so scrolling always works                 |
| Does shading the last quarter pay off? | No: it draws well but nobody in the call notices                                                                                                                | The footage already has the answer. Grandma and Grandpa wave, and in the Team call Daniel laughs and signals OK. No new footage, no words |
| Weakest page                           | Features: 24 equal fragments under good samples                                                                                                                 | Samples first, then one plain list of everything                                                                                          |
| Carry the drawing into a new account   | For: the page promises one drawing that travels, then stops at a picture. Against: shared school computers, a new input from the open internet, privacy wording | Yes, but only by the visitor's own choice, in the same tab, for one hour. That is round 4                                                 |

**Also fixed.** Shading before Sam had finished froze his half of the work. The visitor's changes are now kept apart from his.

**Built.** `useMediaQuery`, the pinned board (`.stage-slot`), clip reactions (`Cue` in `auto-video.tsx`), the visitor's own quarter in the "You" seat, the teacher on video beside the comment, the closing board first on phones.

**Checked.** Landing and website suites on desktop and phone after the change, with new tests for the reaction and the pinned board; screenshots at 390 x 844, 360 x 640 and 1440 x 900.

### Round 4 (2026-12-23)

**The drawing now follows you in.** At the end of the home page "Keep as a whiteboard" leads to sign-up, then to "Is this your drawing?", and from there to a real board made of editable shapes, with the visitor's own pen lines in it.

**Why it is this careful.** The sceptic's list, and what we did about each point:

- Shared school computers: the drawing waits only in that browser tab, for at most an hour, and is gone after signing out. Nothing is saved until the new person says it is theirs.
- Untrusted input: the server accepts only numbers and three names within hard limits, and builds every shape itself. It never accepts board files from the page.
- Double clicks: the board's id is worked out from the person and the drawing, so saving twice gives one board, and nobody can point it at someone else's.
- Age 12, waiting for a parent: nothing is uploaded while they wait, and the hour will usually run out. "Save drawing" (a picture) sits beside the button for that reason.
- Wording: the page no longer says that nothing leaves it. The cookie and privacy drafts describe the new storage.

**Joined up.** This branch now contains the security (PR 15) and app (PR 16) work, so the claim that a call's board can be handed in is true in the same code. Merge 15, then 16, then 14.

### Round 5 (2026-12-23)

Two fresh reviewers, a design critic and a tester, went over rounds 1 to 4. What they found and what changed:

- **Going Back lost the drawing.** It is now restored when you come back, for the same hour. Changing it forgets the saved copy, and so does signing out.
- **Faces were cut off on phones** by the shadow under the pinned board. The shadow now shows only while the board is pinned.
- **The best moment was too quiet.** When you shade the last quarter, the family's picture grows for three and a half seconds while they react, once per visit. It does not move when video is paused or reduced motion is on.
- **The last board said "You made this." after only pressing Clear.** It now needs a real mark. It opens with the pen and a small "Draw here".
- **Keyboard focus could hide** under the header or the pinned board. A test now walks the whole lesson both ways and checks.
- Tablets show the work and the comment side by side, Status rows line up, and the phone header has one loud button fewer.

**Not done.** The critic's boldest idea is to film our own family and class, so the people react to the same drawing. It needs a budget, a filming day and signed consent, so it is for the owner.

**Checked.** Unit tests, lint, types and build pass. Landing and kept-drawing: 52 passed. Website, accessibility and access control: 101 passed, 2 failed, both for one cause in the new meeting join screen (its heading is in the page twice), handed to the app work. Performance: home page at or under its budget.

### Round 6 (2026-12-23): show, do not tell, on the inner pages

**The proposal.** Features, Security and Help had become rows of text. The idea was to give each one thing to do: see what our staff see, practise joining a call, and a search field for features.

**The debate.** A product designer and a sceptic with a security background read the pages and the code separately.

- Both found the same mistake in the plan. It said staff see "no names", but the Admin table shows the host's name. The page now shows the real row, column for column. A test names the columns.
- The sceptic asked for the limits to stand beside it, in normal type: calls are not end-to-end encrypted, and whoever runs the servers could technically reach them.
- Both rejected the search field: with so few items every miss reads as "no". The list is now four short columns.
- The designer cut the practice from eight steps to five screens. The sceptic listed the real words and order, so it teaches what a guest really meets.

**Built.**

- Security: switch one sample call between "What you see" and "What our staff see". The faces, title and board go, and only the host's name travels into the row.
- Help: practise joining a call, from the link to leaving. It never touches the camera and sends nothing. Home links to it.
- Features: samples sit higher, and the list is less than half as long.

**Claims corrected** after checking them against the code: "sticky notes" (the board has no such tool), "everything staff do goes into a log" (looking at lists does not), "report a message" (you report a person), and "keyboard and screen reader support throughout" (no manual screen reader pass yet). The privacy draft (0.15) now lists what staff see about a call and an account.

**Checked.** Website, landing, kept-drawing, access control, email and meeting tests pass, and so do unit tests and the performance budget. The accessibility sweep has the same one failure as in round 5 (two headings on the meeting join screen), waiting for the app work.

**Passed on to the security work.** The Admin table shows full join codes, a test there would miss an added title, and opening lists is not logged.

### Round 7 (2026-12-23): the edges

A fresh tester tried to break the new pages, and found that the timers, the keyboard and fast switching held, but the edges did not. Fixed:

- Text at 200% pushed the menu off a phone and cut off the samples. Everything now wraps, and a test covers every page at 200% and at 320 pixels.
- Without JavaScript, the missing page asked people to drag a dot that was not there, and Help and Security promised things that could not run. They now say or show what works.
- In high contrast you could not see which view was chosen. A name that begins with an emoji showed a broken character. Pressing Mute in the practice was not read out.
- About: a sharper picture beside a shorter text.

Speed, measured as a slow phone on a slow network (4 times slower processor, 1.6 Mbit/s): the headline of the home page is there after 0.85 seconds and nothing jumps.

### Round 8 (2026-12-23): a sentence becomes a to-do

The app work gave meetings a memory (D-047). Features now lets visitors try it: write "Sam will bring the cake by Friday", Sam's picture lights up while you type, and the to-do lands under Sam. It runs the app's own code (`lib/todo-line.ts`), so any sentence works and not only the examples.

The Security page follows the new staff table (D-050), which shows only the last three letters of a meeting's code. The two-headings failure from round 5 is fixed by the app work.

### Round 9 (2026-12-23): pass the pen

**Asked:** a brand reviewer looked for the weakest points of the page. **Answer:** nothing on it gives anyone a reason to show it to someone else, and the Team sample looked like office stock.

**Built:** "Send it to someone". The drawing goes into a link, after the `#`, which browsers do not send to any server. At `/draw` the other person watches the lines draw themselves again, adds their own in blue and passes it back. No account, no upload, no database. The code is a small byte format (`src/lib/pass-drawing.ts`), at most about 2,000 characters, with no text in it.

**Also changed:** the join box asks "Someone invited you?" and takes a link or a code. The Team sample is "Where shall we eat?". The line under the headline says "Free, with no time limit".

**A sceptic then attacked the link and reproduced seven problems, all fixed but one part:**

1. Whoever made a link could mark a line as the reader's own. A link now says nothing about who drew what: everything in it is green, everything added is blue.
2. A straight line that doubled back lost its far end. The distance is now measured to the piece of line, not past its ends.
3. Drawing during the replay did not stop it, and the new line vanished until the end.
4. A full drawing was a dead end. It now offers a new one.
5. Screen readers were not told what had arrived. The pen itself still needed a pointer (fixed in round 10).
6. "Sent" could show for an older drawing, and a second link could leave the old headline.
7. A link can carry a rude drawing or a phone number. The page now says that anyone can make such a link, that we cannot see it, and what to do.

**Left as it is:** opening another link in the same tab drops lines that were not sent. A warning there would cost more than it saves.

**Not taken:** a new headline ("The call ends. The board stays.") is the owner's choice. Merging the middle steps would lose the story.

**Checks:** 463 unit tests, 173 website tests, accessibility, access and speed suites. The speed test failed once because it left the welcome page before Home had opened; the test now waits.

### Round 10 (2026-12-23): phones, a blank page, and a pen for the keyboard

**Looked at:** every website page at phone size, and the newest app work against what the site says. The Help practice still follows the real join screen.

- "Draw something for someone" opened on a homework sheet. It now opens on a blank page. A drawing sent from the home page keeps its circle.
- **The pen works by keyboard** on the home page and `/draw` (the pad on Features followed in round 13): arrows move it (two together go diagonally, Shift goes faster), Space puts it down and lifts it. Freehand drawing is exempt in WCAG 2.1.1, so this is more than the rule asks for. It is the difference between watching and taking part.
- **Left as it is:** the full list on Features is long on a phone. Folding it away would hide the one place that says exactly what is built.

**Checks:** 475 unit tests, 173 website tests, accessibility, access and speed suites.

### Round 11 (2026-12-23): the link before it is opened

A link is judged in the chat it arrives in, before anyone sees a page. A shared drawing showed the general company picture. A meeting link, the one people share most, showed nothing at all.

- A drawing arrives as "A drawing for you", with a hand-drawn face. A meeting link arrives as "You are invited to a call", with an open door.
- **Privacy:** chat apps fetch links and keep what they find. The meeting preview is the same for every meeting: no title, no host, no time. A test holds it to that.
- The pictures come from `apps/web/scripts/link-previews.mjs`, so they can be drawn again.
- The pen drawings on Contact and Status no longer show a dot before each line begins.

**Checks:** 476 unit tests, 181 website and meeting tests.

### Round 12 (2026-12-23): Safari's engine

Every test so far used Chrome's engine. People on an iPad use Safari's. WebKit 2.52 now runs in the build container (WebKitGTK with its own driver, not a project dependency).

- **Opened:** every website page, plus sign-in and sign-up, at computer and phone width. No page was wider than its screen and no script failed.
- **Played:** shading, the pen, "Leave", sending a drawing, the replay, passing it back, breakout rooms, the to-do line and joining the practice call.
- **Found:** `upgrade-insecure-requests` makes WebKit ask for `https://localhost`, so a production build tested at `http://localhost` has no styles or scripts there. The live site is not affected. The security track fixed it (b1ae356), and it was confirmed in WebKit at `http://localhost`.
- **Not covered:** a real iPhone or iPad, touch in WebKit, the file made by "Save drawing", Firefox, and the signed-in app.
- On phones, the empty stretch under "The board stays" is shorter.

### Round 13 (2026-12-23): the accessibility page, line by line

The page had fallen behind the product, and round 10 had claimed too much.

- It said the pen needs a mouse, which stopped being true in round 10. It also said the app follows the device's dark mode. Since D-045 the app is light unless the person chooses otherwise.
- **Round 10 said "every board on the site". The pad on Features was not one of them.** It has its own code, and nobody had tried it. Both now share `use-pen-keys.ts`, and a test covers the pad.
- The page now names the gap that is left: freehand drawing on the real whiteboard needs a mouse, finger or stylus.

### Round 14 (2026-12-23): strangers try the website

A fresh reviewer, who had not seen the site or its code, played four first-time visitors on the running site: Joseph (74, was sent a link), Amara (maths teacher), Daniel (IT lead, 400 staff) and a senior product designer.

**Taken**

- Drawing with a mouse put two black lines across the board. This was a bug from round 10: browsers outline a clicked SVG shape. Fixed, with a test.
- Joseph typed "Connect" in the join box and got nowhere. The box now says "Sent a link? Just tap it. Practise first", and its error says the same. Help answers "Is it safe to open the link?".
- Sign-up did not say that Connect is still in testing. It does now, before the email field.
- The board shrank and Ana was cropped while Grandma reacted. She still laughs, and nothing changes size.
- "Where shall we eat?" turned into fractions homework. A team now goes from the saved board to the last one.
- On phones the board said "Returned" while "Turn in" was still waiting. The step was measured against the board's full height, not its pinned height. Text also slides under the pinned board softly.
- "Private, and built to stay that way" promised more than the page. It is now "What we can see, and what we cannot." "Our staff console cannot look in" is now "Our staff tools cannot open your calls". The home page says how many people a call was tested with.

**Left for the owner**

- "Start free" and "Start a meeting" stay, although Connect is not open yet. The reviewer would replace them with "Try the sample call" until it opens.
- Nobody is named on About. A name would answer Daniel's first question.

### Round 15 (2026-12-23): "Nobody can see or hear me"

**First, GitHub.** The three tracks together have 364 browser tests, and a run hit the 30-minute limit. They now run in two halves on two machines. Every test is kept.

**Why this round.** The commonest trouble on a first call had one sentence of help on the whole website, and it was wrong on phones. There is now a real check at `/check`: say hello for four seconds, then see and hear yourself the way others will. It can be sent to someone as a link before their first call.

**Debate.** A designer for older people argued for it, a browser and security engineer against it. They had not seen each other's answers.

| Question                                     | Position                                                                                                                                                | Outcome                                                                                                                                                                        |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A camera on the website, after D-044 said no | A no here also blocks the first real call                                                                                                               | Only on its own page, for people who came to check, with nobody waiting. The page says "Choose Allow" before the browser asks, and how to undo a no. D-057 replaces that point |
| On Help or on its own                        | Both: its own page. Practice says that the camera stays off, and that must stay true                                                                    | `/check`, linked from Help and from the practice call                                                                                                                          |
| One question or two                          | Designer: both devices at once. Engineer: one at a time, so that one failure does not sink both                                                         | At once, so there is one question. A missing camera falls back to sound, and "Check only my sound" is offered when it is blocked                                               |
| Play it back at once                         | iPhones play quietly while a microphone is on ([WebKit 218012](https://bugs.webkit.org/show_bug.cgi?id=218012)), and may refuse to play without a press | Devices go off first, then a button                                                                                                                                            |
| "Everything works"                           | A promise nobody can keep: the call may ask again                                                                                                       | "Your camera and sound work. On the call your browser may ask once more"                                                                                                       |

**Found by trying it in Safari's engine with a pretend camera.** The recording was empty. The exact MP4 format we asked for allows pictures up to 720 x 480 only, and ours was larger. Every Chromium test had passed. The browser now chooses for itself. If a recording still cannot be played, the page says what it did check.

**Also.** Silence and a covered lens are noticed. The camera goes off when the page is put away, left or stopped, and a late yes cannot turn it on. The real page before a call told phone users to click a camera icon in the address bar, which phones do not have. It now uses the same words as the check.

**Still to do by a person.** Try it once on a real iPhone and a real Android phone. The menu names come from help pages and change often, so the text says where to press more than what it is called.

**Checked.** 24 tests for the check, the website suite (143 passed, 3 skipped), the whole path in WebKit.

### Round 16 (2026-12-23): when the letters are bigger

**Found.** The website had been checked on small screens, in high contrast and without a mouse, but never with the setting that older people use most: larger text. At 160% the headings grew and everything a person presses stayed at 13 to 15 pixels: buttons, form labels, the join box, hints. One line in `globals.css` fixed the base size in pixels. The message in the practice call was cut off, and at 200% two pages ran off the screen.

**Changed.** Every text size on the website is now relative to the person's setting, and so are the widths at which the layout changes. Somebody with very large text on a computer therefore gets the roomier phone layout, without a separate design. Headings stop growing before a long word leaves the screen. When a phone holds fewer than about 30 letters in a line, the join box takes two rows, the header keeps only Menu, and the pinned board steps aside for the words. At the normal size nothing changes.

**Rule from now on.** Text sizes in `rem`, never in pixels, except inside a drawing.

**Passed on.** The app's own components still have about 20 sizes in pixels. The app track was told.

**Checked.** `e2e/large-text.spec.ts` opens 13 pages at 150% and 200% through the browser's real setting, on a phone and a computer.

### Round 17 (2026-12-23): someone else tries the camera check

A tester who had not seen it built tried to break the newest pages, then walked the site as a 74-year-old with a link, a head teacher and a designer. Twelve findings.

**Taken**

- **Privacy: the camera could start on a hidden page**, if the yes came after the person had switched away. It now looks once more after the answer and lets go.
- A blocked microphone said "Press Try again" for ever, because only the camera's permission was read. Both are read now, and the blocked one is named. A browser that refuses twice without asking gets the settings steps.
- A blocked camera was called missing "and that is fine". Joseph would have been invisible on Sunday. It now says that it is blocked, and offers "Now my camera" after the sound.
- A microphone in use was blamed on the camera. An interrupted playback stuck on "Playing". Chrome on an iPhone got Safari's steps.
- "3, 2, 1" before the hello. Joseph can breathe in, and a screen reader has finished talking.
- At 200% text: the marking table becomes one block for each pupil, the homework cards no longer run under each other, the footer has one column.
- **"Ready for a school? Not yet."** Security now says what already protects pupils and what is missing: an agreement to sign, policies approved by a lawyer, where data is kept, a virus scan. Features links to it from the classroom part. Selling homework tools without saying this was the site's least honest silence.

**Left for the owner.** The tester also named "Start a meeting" as the wrong first button for someone with a link, before Connect opens. That is the third reviewer to say so.

**Checked.** 38 tests for the camera check (every finding that could be reproduced has one), the 150% and 200% suite.

### Round 18 (2026-12-23): an old phone on a weak connection

Every page was measured as a slow phone sees it: 400 kbit/s, 400 ms delay, a processor six times slower.

**Found.** The first words are there after 3 seconds and nothing moves afterwards, but buttons only answered after 6 to 10. In that gap a press did nothing, and "Create account" reloaded the page and emptied the email box. To Joseph that is a broken site.

**Weighed.** The designer's view: grey buttons until ready. The critic's: that punishes everybody for a gap most people never see. The engineer's: remember the press. Chosen, with the security view's conditions: the page's own nonce, nothing stored, nothing sent, and only the last press, once, within 30 seconds (D-062). It covers the app and Admin too, because the same gap exists there.

**Also.** The first picture on Features was loaded like one far down the page. Now it goes first: 7.5 seconds became 3.2.

**Checked.** `e2e/early-press.spec.ts` holds the scripts back and signs up, types, presses twice, follows a link and sends a meeting code. Website suites 231 passed, app and Admin suites (accounts, Admin, accessibility, meetings, hardening, awkward, messages) 91 passed.

### Round 19 (2026-12-23): Help answers what people get stuck on

The app now links to Help from its menus, and Help only covered joining. Added after reading how each thing really works: calling someone, nobody answering, a missed call, a sign-in code that never came, larger words. Each new answer has its own address (`/help#no-code`, `#call`, `#no-answer`, `#missed-call`, `#text-size`) and opens by itself, without a script.

**Said plainly:** a call only rings where the other person has Connect open. Call alerts exist but are off and untried on a phone, so Help does not mention them.

**Checked.** Website and large text suites, 127 passed. A new test opens one answer by its link.

### Round 20 (2026-12-23): Firefox

Chrome's and Safari's engines had been tried, Firefox never. A current Firefox (153, from conda-forge) was run here with its pretend camera: 13 pages at two widths, the lesson, drawing, the camera check with playback, the 404. All the same as in Chrome, except one.

**Found and fixed.** On a computer without a speaker, Firefox does not let a page measure sound, though the microphone works. The camera check then said "We did not hear you". It now judges silence only when it could measure, and otherwise goes on to the playback, where the person hears for themselves. The same if a headset and the speaker run at different rates.

**Looked into.** GitGuardian reports two secrets in `src/server/push/encrypt.test.ts`. They are the example keys of RFC 8291, printed in thousands of public files. Nothing leaked. The code and the scanner are left as they are; the owner can mark them as test values.

**Checked.** Camera check suite 40 passed, with a test for this case.

### Round 21 (2026-12-23): very large monitors, and phones held sideways

**Found.** At 2560 pixels wide the site used just over half the screen and the people were tiny. The step for big screens stopped at 1600, and it also cancelled the new "Larger" text setting. On a phone held sideways "Draw something for someone" opened with its title off the screen and a board taller than the display, and the first button on Home was cut off.

**Done.** Two more steps for large monitors (137.5% from 2080 wide, 200% on a 4K screen that is not scaled), multiplied by the size chosen in Settings. Distances inside the sample screens are in rem as well, so the homework card keeps its shape. On a sideways phone: smaller titles, the menu scrolls away instead of taking a sixth of the screen, and the board fits.

**Checked.** Website suites 245 passed, with two new tests, and screenshots of ten views at 2560, 1920 and 844 x 390.

### Round 22 (2026-12-23): the site as a screen reader speaks it

Five pages read as spoken text, line by line. The order, headings, forms and boards make sense. Two gaps: the sample call never said that it is a sample (only a line under the headline did, far from "Leave"), and its people were one run of names. The stage now has a name for each step ("Sample call to try"), and the people are a list. 177 tests passed.

**Also.** The steps for a blocked camera told Firefox users to turn on switches that Firefox does not have. They now describe what is there ([Mozilla's instructions](https://support.mozilla.org/en-US/kb/how-manage-your-camera-and-microphone-permissions)): click the X next to Blocked. The page before a real call uses the same words.

### Round 23 (2026-12-23): three fresh reviewers

A designer, two pretend visitors (Joseph, 76, with large text; Amira, 34, a tutor comparing with Zoom) and a fact checker who read the code. None had seen the earlier rounds built.

**Taken now**

- **Early presses were still lost** when only part of a page had arrived. React stops typing and clicks in such a part before anyone else hears them. The watcher now listens first and judges afterwards, part by part. Ticked boxes really count, a press is given up after 20 seconds, and leaving the page forgets it. The reviewer's case is a test.
- **Seven sentences said more than the app does:** who can be blocked, what is scanned, what staff see (the last emails were missing), the name of the join button, where missed calls show, who can give to-dos, where a recording is kept.
- **Tutors are told too.** The warning about pupils stood behind "Asking for a school?". Amira runs a business and would have walked past it. It also says that students need an account, from 12.
- "Join" with large text answered below the screen. The answer is above the box now. The code of the practice call gets its own answer.
- The to-do sample starts with a sentence typed, and the to-do lands on Sam's picture as a note.
- Zero points no longer come with "Well done".

**Next round:** the designer's three ideas (the drawing page shows what will happen, Feedback gets its own picture, a folded drawing that three people make).

**Left for the owner, named by a fourth and fifth reviewer:** "Not open yet" beside "Start a meeting" and a sign-up that works. **Not taken:** comparing with Zoom by name (we have not measured it), a waiting list (it would collect addresses before the privacy policy is approved).

### Round 24 (2026-12-23): fold the page

The designer's three ideas from round 23, built and looked at on a desktop, a tablet and a phone.

- **`/draw` showed an empty box and asked for faith.** A smile now draws itself once and gives the page away; touching the page or pressing a key ends it at once. After sending, the visitor sees their own drawing appear the way the other person will. With reduced motion neither plays. On phones the button sits right under the page being drawn on.
- **"Finish my drawing".** The old folded paper game, through a link: you draw the top, the friend sees only the ends of your lines, draws the rest and unfolds it. The designer wanted three people (head, body, legs). Turned down: a third turn needs somebody to know who is next, and a game that stalls halfway is worse than a short one. Two people always finish, and the answer goes back as an ordinary open drawing.
- **What could go wrong with a covered half.** It could hide something unkind until it is opened. So the page says before opening that anyone can make such a link and that we cannot see it, "Just unfold it" is always there, and a screen reader is told that the top half is folded away. The page never says "secret": the whole drawing is in the link.
- **Feedback looked like homework with a small picture added.** The last step now belongs to the teacher: Mrs Hale takes the large place and the drawing moves beside her, with the comment under it. Both boards are still the same element, so the drawing travels.
- Features has a link from its sample pad to `/draw`.

### Round 25 (2026-12-23): catch up with the app

The app and security tracks built things that the website either did not show or no longer described exactly. Read against their logs and code.

- **Writing on homework.** The sample class on Features now has Tick and Pen on the pupil's work, like the app. Marks go with the points: change one and the work has to be returned again. In Tick mode a finger still scrolls the page, because a board that catches a thumb is a trap on a phone.
- **"Start a meeting" asked for an account without a word.** Named by three visitors in two rounds. The sign-up page now says that the person who starts needs one and the guests do not. After "Keep your drawing" it says that the drawing becomes the first whiteboard. Both use the line the app already had for people who arrive with a link. Turned down: a page in between, which is one more thing to press.
- **"Nobody is watching you read this"** left something out since browsers report broken pages (D-061). It now says what is sent, and that it never says who.
- Features names two new things: handing the pen to one person, and homework that is given out when it is ready.
- Found by the tests: the new tools did not fit at 200% text on a phone, and two buttons called "Undo" on one page cannot be told apart by ear. Both fixed.

### Round 26 (2026-12-23): somebody draws back

Looked at all pages again side by side. The weakest promise was the whiteboard on Features: "Draw together", over an empty pad that nobody answered.

- **Sam draws back.** Draw a circle and it gets a face, an upright line becomes a flower, a level line carries a boat. It is told by the shape of the line with plain rules (`draws-back.ts`), in the page, and nothing is sent.
- **What the sceptic in me asked.** Is it a gimmick? It shows the one thing that sets the board apart, which no sentence did: another hand on your drawing. Will it get in the way? Sam waits until the pen has rested, never draws over anything, ignores strokes smaller than a thumb so that writing is left alone, and stops after five. Is it honest? The text under it says that Sam is a sample.
- **For everyone.** With reduced motion the answer is simply there. A screen reader hears "Sam gave it a face". Undo takes a line and its answer together. The keyboard pen gets answers too.
- Lines on the pad were hair-thin on phones. They are now as thick as on a computer.

### Round 27 (2026-12-23): break what is new

Two reviewers who had not seen the site before. One attacked the drawing parts of rounds 24 to 26 and reproduced 12 defects, the other walked the site as a 71-year-old on a phone and as a teacher of adults.

- **Worst of the 12, all fixed.** A quick line on the Features pad lost its end, because it was read from the screen and not from the hand. The teacher's comment was cut off on small laptops once the visitor had also used the pen. Low windows (a laptop that is zoomed in) got pictures taller than the screen. A double press on "Unfold it" also sent the drawing. After opening a link in the same tab, Back showed the address and not the page. A second tap on Send went around the share sheet.
- **From the visitors.** "Draw" is in the menu, since it is the one thing anybody can use today. Teachers of adults are told that it is for them once Connect opens. The caption box no longer stands empty.
- **Not taken.** Another subject for the drawing on each page: the circle is the thread of the site (D-044). Folding away the list of features: people who compare want to scan it.
- **Kept for the owner.** "Start a meeting" beside "not open yet", named again.
- **Taken further:** the practice call for one person, see round 28.

### Round 28 (2026-12-23): a practice call made for one person

**Why.** The person Connect is for is somebody's dad. He does not go looking for a practice call on a Help page. The person who wants to call him does. So she makes it: his name, her name, a drawing. He opens her link, practises joining, and finds her drawing where her picture would be.

- `/practice`, in the footer and under the practice call on Help. Names and drawing travel after the # and never reach a server (`src/lib/practice-link.ts`). Drawing nothing sends a smile. "See it first" shows exactly what the other person gets.
- **Security engineer:** a hostile link could show a name made of letters that print nothing, or "Connect support". Names are now letters and name marks only, in one alphabet, at most 30, and never start with our own name. No digits, links or free text get through. A list of banks was turned down: never complete, and it would look like a promise. "Not sure she sent it? Call them and ask" stands at the top instead of below.
- **Sceptical critic:** "Skip to content" broke the page, Back threw the drawing away, a second link carried on from the first, a full stop after the link made it "not whole", and his own picture covered her drawing. All fixed (`src/lib/link-code.ts`), also on `/draw`, which had the same faults.
- **Not claimed:** nobody is waiting, and the page says so on every step.
- Tried in Safari's engine and Firefox, together with rounds 24 to 27 (folding, Sam's answers, marking): no differences.
- A practice link sent in a chat has its own picture: "A practice call for you", with a drawn smile on a screen and you in the corner. Before, it promised only a drawing.
- What the app learned today is now on the website: single dates of repeating calls, who is not here yet, call alerts, one search, the page for parents. Help was wrong about one thing: a call also rings where somebody turned on call alerts, not only where Connect is open.
- GitHub stopped running checks at 15:37 UTC because of the account's billing. All suites were run here instead.

### Round 29 (2026-12-23): the accessibility page is something to use

The weakest page was the one for the people Connect is most for: a statement in small print. It is now one call to use in three ways.

- **As usual, larger, or with your eyes closed.** With eyes closed the pictures are gone, and what a screen reader says stands in their place. The words are the real call's own labels and announcements. "Read it aloud" speaks them, and appears only if the device has its own voice: some browsers send the words away to be spoken, and that would break what Security promises.
- **Sceptic:** is it a show for people who can see? Yes, on purpose. The page itself works with a screen reader as before, and the line is hidden from one, so nothing is said twice. The people who choose for a school or a parent learn in ten seconds what a paragraph did not tell them.
- **A gap added to the list:** what is on a whiteboard is not described to a screen reader.
- **Found in the real call while copying its words:** "Unmute" was also marked as pressed, which says two opposite things. The app track corrected it the same hour.
- **Kept in step with app round 9:** the practice call asks for the name first, as the real one now does. Help explains "I can't come", and the join box says what is wrong with a code.

### Round 30 (2026-12-23): two fresh pairs of eyes

A design director and a tester who had not seen the site before went through every page on a computer and a phone: 10 weaknesses and 12 defects.

- **Home on a phone.** The board that stays on screen covered its own buttons and passed over the teacher's face. It is now an ordinary part of the call at first, gets small once the call has ended, and leaves before the teacher comes.
- **`/practice`.** The form cleaned names while they were being typed, which broke Chinese and Japanese keyboards; it now waits until the person leaves the field. Back, Forward and "Start a new one" no longer lose the form. A drawing with too many lines says so at once.
- **Security.** In "What our staff see" the hidden parts stay in their place, closed, and the row staff do see lies on top. Before, an empty box looked like a fault.
- **"Skip to content"** no longer changes the address, which on `/draw` and `/practice` holds the drawing.
- **404.** The dot lay on the words in a low window. The cable is now shorter there.
- **Text at double size on a 320 px phone.** The existing test looked at larger phones only. Samples on Home, Features, Help and Security ran off the side. They now stand in a column, and a new test covers all 14 pages.
- **Limits.** The security track gave each person a share of the day's email. Features now says so (about 140 invitations a day, or share the link) and gives the size of a whiteboard. `src/content/features.test.ts` compares the page with the app.
- **Kept in step with app round 11:** Features lists worksheets, examples written again step by step and calls that return by themselves. Help answers "My internet stopped in the middle of a call".
- **Not taken:** folding away "The whole list" on Features (people comparing products look for it), a photo in place of the drawn "You" (nobody else should stand for the visitor), and new words on the main buttons (the owner's choice).

## App experience (sign-in, dashboard, meetings, whiteboards, classes, messages, calendar, settings)

### Round 1, 2026-12-23

**Audit.** The app ran with realistic data (a teacher, a student, three classes, meetings, work, messages) and every screen was captured on a computer and a phone. The server side was solid. The screens were not: nine text links as navigation that wrapped to two lines on phones, a Home that only knew about meetings, no faces, no icons, the same bordered list everywhere, and placeholder sentences such as "Past meetings will appear here once calls are live".

**Debate, pass 1.** Four reviewers with different jobs and different models read the code, the screenshots and a draft plan.

| Proposal                                                                 | Challenge                                                                                                               | Outcome                                                             |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| A ring that fills up as a meeting approaches, as the product's signature | Designer: "gimmicky as a system", it reads as a timer and has no honest starting point                                  | Dropped. The ring stays for loading, for signing in and for joining |
| Home as a dashboard                                                      | Designer: use the logo's dot instead. The dot is you, on a line through the day, and every meeting is a gap in the line | Accepted                                                            |
| Attendance with durations in meeting recaps                              | Security: that is surveillance of pupils and staff                                                                      | Durations will not be shown                                         |
| Anonymous class pulse over the call's data channel                       | Security and architect: every browser can see the sender, so it is not anonymous                                        | Has to go through the server, counts only                           |
| Search that finds people                                                 | Security: must never be a directory. Only classmates and people you already talk to, never emails                       | Accepted as a rule                                                  |
| Live updates over a new socket                                           | Architect: one merged request every few seconds is enough on one server and has less to break                           | Accepted                                                            |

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

| Proposal                                                          | Challenge                                                                               | Outcome                                                                                                                                                     |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The call shows who is speaking with moving rings                  | The owner called an earlier call screen too playful                                     | No motion. Two people fill the screen, more share it evenly, and people without a camera get their colour                                                   |
| Tell people that others can hear them                             | Tester: that is the first question in every call                                        | A quiet line, sent by the other person's own browser, so it is only said when it is true                                                                    |
| Save schoolwork while the student types                           | Security: then the teacher watches a child think                                        | It saves by itself, and teachers see nothing at all until it is turned in                                                                                   |
| Search over messages too                                          | Security: private text ends up in logs, and results from someone who blocked you hurt   | A person's own things and their own conversations, except with someone who blocked them or whom they blocked. Sent in the body of the request, never logged |
| Understand "Algebra tomorrow 4pm with Maya" with a language model | Everything has to be free, and private                                                  | Plain rules that run on the person's own device                                                                                                             |
| Meeting summaries made by AI from the sound                       | Costs money, stores speech, and records children                                        | Not built. People write down what matters, in one line                                                                                                      |
| Notes for everyone in the call                                    | Security: guests come and go; a child must not get tasks from an adult they do not know | Accounts only. Only hosts give to-dos to others, only to someone they could also write to, and that person can say no                                       |
| Someone who came once to a weekly meeting reads all its notes     | Security: they would see what was said before and after                                 | They read the days they were there. Class members read from the day they joined                                                                             |

**The idea worth keeping: a meeting that remembers.** The host writes a plan. In the call there is one line to write on, and "Samuel will bring the stopwatch by Friday" becomes a to-do for Samuel with the right day. It waits on Samuel's Home, where one press finishes it. The next time the same meeting starts, what is still open is on top.

**Decisions made while building.**

- _A test caught lost words._ Leaving the plan box called the function that throws away unsaved text (made for buttons that send the same words themselves). There is now a separate one that saves first.
- _A plain signal instead of the note itself_ goes to the others in the call, and they read it from the server. So nobody can fake a note in someone else's name.
- _Calling someone rings at once._ A reviewer wanted "are you sure?" first. Kept as it is: every phone works this way, and hanging up is one press.
- _One page heading._ The page before a call had its title twice, once for each screen size. The accessibility test counts them, and it is now one heading that moves.

### Round 3, 2026-12-23: the parts people come back to

**Critique.** New reviewers, again without the history, looked at the running app and its code. What mattered most: words could be lost when two windows were open, calling someone was more work than it should be, pupils could not see that their class was meeting, and a list of whiteboards was only a list of names. The security track then reviewed the result twice, with six and eight findings. All are fixed.

**What was weighed.**

| Question                                                       | Against the first idea                                    | Decided                                                                                          |
| -------------------------------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Two windows save the same answer. Does the newest win?         | The older window then removes newer work without a word   | Every save names the version it started from. When two differ, the person sees both and chooses  |
| Keep unsent words on the computer?                             | The next pupil at a shared school computer could see them | In the tab only, under the account's id, cleared on signing out                                  |
| Should Answer be ready for the Enter key when a call comes in? | Someone who is typing would answer by accident            | No button takes the keyboard. Decline, Voice only, Answer                                        |
| Email everyone when a class starts meeting?                    | The class has started before the email is read            | A notification and a line on Home while it is on. No email                                       |
| Save a picture of each whiteboard?                             | A second copy of a drawing to protect and to erase        | Drawn from the board when it is asked for, as plain shapes, after the same access check. No copy |
| May someone who came once read all notes of a weekly meeting?  | They would read days they were not there                  | The days a person was there are kept for 12 months, and those are the days they can read         |

**Measured with a busy school.** The security track filled a copy with 20,000 people, 500 classes and a million messages. The list of coming meetings on Home went from 700 ms to 37 ms. A long class stream comes in pages. Whiteboard pictures are drawn one at a time, with a size limit, because drawing a big one held up the whole server.

**Simpler screens.** Messages opens the newest conversation on a computer and only the list on a phone. A pupil's grades are a list with the grade in large type, and the teacher's words stay in view while the work is improved. One meeting has the plan and notes on the left, the link and the people on the right. Time zones are called "Chicago, Central Time".

### Round 4, 2026-12-23: when things go wrong, and the first visit

**Critique.** Four reviewers without the history: a designer, a tester who tried to break it, a first-time teacher and pupil, and later a sceptic with a security engineer. The tester found 15 defects, most of them in moments nobody plans for: a lost connection, a double press, two people calling each other at once, a pupil taking work back while the teacher grades an old page.

**What was weighed.**

| Idea                                                           | Against it                                                                                               | Built                                                                                     |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| A handwritten note for someone who does not answer a call      | Nobody can check a drawing for abuse without staff looking at private pictures, and children use Connect | A typed note, sent as an ordinary message that can be reported and blocked like any other |
| Show on Home where the whiteboard was left at the last meeting | Someone invited today would see a drawing from before they came                                          | Only the host sees the picture                                                            |
| Show a missed call from anyone                                 | A pupil would be asked to call an adult back, with the adult's words on the page                         | "Call back" is not offered to anyone under 18, and the words are hidden there             |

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

| Found                                                                                        | Done                                                                                                           |
| -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| A hand raised in a breakout room reached nobody                                              | The server tells the hosts, wherever they are, with one press to go there                                      |
| Turning off your own camera said that the host did it                                        | The call knows who did what                                                                                    |
| A lost connection looked like a frozen meeting                                               | It says so, comes back, and the chat notes that you were away                                                  |
| The whiteboard closed for a host who came back, and the chat was lost between rooms          | Both survive                                                                                                   |
| The switches before a call looked on when the camera was blocked or in use                   | They show what is really happening, and how to fix it                                                          |
| At 24 px text the pupil's page and grading ran off a phone's screen, buttons cut their words | Sizes follow the reader's letters everywhere. A new `tight:` variant measures the width in letters, not pixels |
| Removing or deleting something threw a keyboard user to the top of the page                  | `KeepPlace` keeps the focus in the part of the page they were in                                               |
| One press deleted a post or a message for everyone                                           | It asks first                                                                                                  |
| Nothing told a screen reader about a new message or someone waiting in the lobby             | Both are spoken                                                                                                |
| The pupil's assignment page put the work in a narrow box at the side                         | The work is the page, with three buttons to add to it                                                          |
| A class page was a list of notices                                                           | What is due next comes first, writing is one quiet line until needed                                           |

**Debate: "Share this lesson"**

The idea: after a class meeting, one button gives the class what was drawn. A sceptic (also asked to think as a teacher) and a security engineer each read the code and argued separately.

| Question                                       | Views                                                                                                                                                                                        | Decided                                                                                                                                                                                                                                                                             |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Is it needed at all?                           | Sceptic: only for pupils who were away. "Keep a copy" works only for people who were in the call. A teacher can do it today in five steps, which nobody does with the next class at the door | Build it, small                                                                                                                                                                                                                                                                     |
| A frozen copy of the board?                    | Security: no. A copy keeps photos that were deleted from the board, the owner can still draw on it, and removing it from the class leaves it behind. It needs a new kind of board            | Neither copy nor board: **a picture**. It is made in the teacher's browser from what is on the screen, so the class gets exactly what the teacher saw. It goes in as an ordinary file: no erased strokes, nobody can draw on it, it counts towards the space, and Remove removes it |
| Where?                                         | Sceptic: the screen after the call misses the teacher who closes the tab                                                                                                                     | There, and on Classwork until it is shared, put away, or 18 hours old                                                                                                                                                                                                               |
| Old drawings from earlier lessons              | Both: a class has one board for ever                                                                                                                                                         | Offered only after a new change, the picture shows everything, and the text says so                                                                                                                                                                                                 |
| Two teachers, two presses, a change in between | Security: the database must decide                                                                                                                                                           | One row is marked with the exact change that was shared. Anyone late gets "The whiteboard has changed. Look at it again"                                                                                                                                                            |

Turned down: letting absent pupils copy the board themselves (a teacher should look first), a title box, a choice of pupils, a post in the stream as well, a reminder.

**Not done, on purpose:** a pupil who later deletes their account stays in a picture that a teacher shared, as with a photo of a real whiteboard. The policy does not say that yet and a lawyer should see the wording.

### Round 6, 2026-12-23: missed calls, plain settings, and a call when Connect is closed

**Found by three fresh reviewers.** One tried to break round 5 (9 defects), one used it as a 68 year old who is called by family (12 findings), one looked at every screen as a designer (calendar, meetings and settings came out worst).

| Finding                                                                                        | What was done                                                                                                                                       |
| ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| A missed call led to "No conversations yet"                                                    | Calls have a place in Messages: in the list, and between the messages where they happened. The notification opens the conversation with that person |
| A hand in a breakout room was lost when the host changed rooms, and "Go to Room 1" put it down | Hands in rooms are kept by the server until someone deals with them, also once the host is in that room                                             |
| A failed delete closed the box as if it had worked                                             | It says so and stays                                                                                                                                |
| A cropped photo showed whole in the lesson's picture                                           | Only the part that was kept is drawn                                                                                                                |
| Typing "Grace" and pressing Save failed while her name was on the screen                       | One match is enough, and the page says who will be invited                                                                                          |
| Settings tabs were cut off on a phone, 14 email boxes and a Save button                        | A plain list that says how each thing is set. Switches that save themselves, only for what can happen to this person                                |
| 21 meetings started with one press filled the Meetings page                                    | They fold into one line with "End them all". "Now" has only what people are in or what is due, "Coming up" has one column of days                   |
| Four overlapping meetings in a day could not be read                                           | Never more than two side by side, then "3 more", which opens the list. Today is wider. What is before the opening hour stands in its own row        |

**Text size.** Round 5 made every size follow the browser's letters, but few people know where to change those. Appearance now has Normal, Large and Larger. All screens of the app are checked at the largest on a phone.

**Debate: should a call reach someone when Connect is closed?** Three roles, separately, each with the code; the sceptic also with the web.

| Role                   | Position                                                                                                                                                                                                                                                                                          |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Security               | Yes with conditions: only the push services of real browsers, adults only, tied to the sign-in, a limit for each pair of people, nothing but a name, no message to the caller about it. Showed that under-18s can be called only by people from their classes, so family is not the case for them |
| Sceptic                | Do not build "Ring this device": there is no ringing on the web, a closed browser on a computer often gets nothing, an iPhone needs Connect on its Home Screen. Accepts an alert with honest words. Named the words to avoid: "ring", "never miss", "always", "works when closed"                 |
| Architect and designer | Yes with conditions: sent after the answer to the caller, never through the email queue, every ending takes the alert off again. Checked that the test browser cannot reach a push service, so the tests play one                                                                                 |

**Decided:** a call alert, off until the server has its keys and the person turns it on. All of security's rules and the sceptic's wording. Written with Node's own cryptography instead of a new dependency; the example in the standard passes byte for byte. **Turned down:** message, class and reminder alerts; answering from the alert; asking on arrival; alerts for under-18s before the DPIA is updated.

**Not shown yet:** a real phone. Nothing here has gone through Google's or Apple's service, because that needs a server on the internet. Try a locked iPhone, an Android phone left overnight and a computer with the browser closed before telling anyone that it works.

### Round 7, 2026-12-23: the call on every screen, and work from start to finish

**Found by three fresh reviewers, 39 findings.** One tried to break round 6 (12 defects, all fixed), one judged the call as a designer on six screens (15 findings), one lived a week as a teacher and one of the pupils (12 worst moments).

| Finding                                                                           | What was done                                                                                                                                                   |
| --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "End them all" on the Meetings page could end a meeting people had just come into | Only the meetings on the page, and only if nobody is in them when the button is pressed                                                                         |
| A call that was replaced by a new one stayed "ringing"                            | It is a missed call. Ringing older than a minute is too                                                                                                         |
| On a phone the call cut heads off, and the toolbar had more buttons than fit      | Whole faces, square tiles on phones, and as many buttons as the letters leave room for. A call between two people has Mute, Stop video, Chat, More and End call |
| An assignment was announced before its worksheet was on it                        | Files, links and whiteboards are added first. Then "Assign", or "Save for later", and nobody in the class sees it until then                                    |
| Homework on a whiteboard had no way back to the homework                          | "Done" goes back to it, where it can be turned in                                                                                                               |
| Handed-in PDFs and photos had to be downloaded to be read                         | They open on the page, can be enlarged, and the whiteboard is there as a picture                                                                                |
| Feedback could not point at anything                                              | Comment, Tick and Pen on the page itself, see the debate                                                                                                        |
| Home said "No meetings coming up" over work due tomorrow                          | With no meeting ahead, the most pressing work is what the page is about                                                                                         |
| Three classes were all called "Yea" (Year 10, Year 11, Year 9)                    | 10M, 11M, 9S                                                                                                                                                    |
| To let one pupil draw, everyone had to be let draw                                | "Let them draw" for a raised hand while the class watches, and Stop. In a call the board opens with the pen in hand                                             |
| A tip explained how to join with a code to someone who had just done so           | Tips leave out what the person has plainly done                                                                                                                 |

**Three gaps the security role found while judging the debate, closed first.** A picture erased from a whiteboard was still in what the server sent. The files and whiteboards of a student who had left the class could still be opened by its teachers. A PDF with huge pages could freeze the browser of whoever opened it.

**Debate: writing on a pupil's page.** Three roles, separately, with the code; the sceptic also with the web. Then one more turn on each other's points.

| Role                   | Position                                                                                                                                                                                                          |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Designer and architect | Reading on the page comes first, ink second. Marks are a layer of their own, never changes to the pupil's file, and belong to the version they were made on                                                       |
| Security               | Yes with conditions: the three gaps first, what is not returned must never be selected for a pupil, saving stops the moment the pupil takes the work back, the download of your data holds only what was returned |
| Sceptic                | No red pen. Numbered comments that are typed, because a mouse writes badly. Do not say "just like paper"                                                                                                          |

**Decided:** all of the conditions. Comment, Tick, Pen, Rub out and Undo in green. The pupil gets "3 comments on your work" and a list under the page that a screen reader can read. **Turned down:** red ink, stamps and stickers, marks that change the file, live marking while the pupil still works, a grade counted from ticks.

**Checked:** by hand on a computer and a phone as teacher and pupil. The grading test types into the comment box after a tap on a phone, and fails if the page moves under the finger.

**Not shown yet:** marking with a real stylus on a real tablet.

### Round 8, 2026-12-23: a week at work

**Found by three fresh reviewers.** One tried to break round 7 (11 defects, all fixed), one worked a week in an office with it (12 worst moments), one judged the whole app as a designer (14 findings).

| Finding                                                                          | What was done                                                                                                                            |
| -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| A weekly meeting could not be moved or cancelled for one week, only for good     | "Just one date" when editing, "Only Mon, Dec 28" when cancelling, and "Put it back". Calendar files say the same (RECURRENCE-ID, EXDATE) |
| After a new time for every week, the weeks before were gone from the calendar    | The dates it was held on stay                                                                                                            |
| Someone taken off the list read that the meeting was cancelled                   | "No longer invited. You do not need to come."                                                                                            |
| Every small change sent everyone an invitation again                             | Email only for a new time or a new name. The page says who got one, and says so when nobody did                                          |
| "It was Mon, Dec 21" named the first week, not the one people had in mind        | The next date                                                                                                                            |
| Notifications told times on the host's clock                                     | The time itself is kept, and each reader sees their own clock. Emails too, for people with an account                                    |
| Notes, plans and to-dos could not be found, past weeks neither                   | Search reads them, by the same rule as the notebook. "Earlier" lists each day someone was there                                          |
| In a call nobody could see who was still missing                                 | "Not here yet" for the host, one press tells them, and the link is at hand for everyone                                                  |
| Two people who had met in a planned meeting were strangers to Connect afterwards | A host and someone they asked, who then came, find each other by name. Adults only, blocks count                                         |
| Nothing warned of a double booking                                               | "You already have Physics club then" while the time is picked                                                                            |
| Someone waiting at the door was only a notification                              | Home says who is waiting, and the button is Join                                                                                         |
| "Earlier" and "Coming up" said "you hosted" and "2 invited"                      | People by their colours and names, a line as long as the meeting, and the drawing for a meeting that left one                            |
| The meeting page after a meeting still wanted to start it                        | The whiteboard first and large, when it last met and with whom, and Start is quiet until it is time                                      |
| A press on the menu showed nothing until the page came                           | The place lights up at once                                                                                                              |
| Class tabs jumped up and down                                                    | The head has the same height on every tab                                                                                                |
| Pictures of wide whiteboards were specks                                         | A small picture shows what was drawn last                                                                                                |
| On a phone, signing in was a bare form. On a computer two rings turned at once   | The ring with people is in the corner of a phone too, and only it moves                                                                  |
| One of the colours for people was the blue of buttons                            | Warm stone instead, and two more colours                                                                                                 |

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

### Round 11, 2026-12-23: worksheets, and a bad connection

**Three fresh reviewers first.** One attacked round 10 (8 defects), one used the app at 400 kbit/s with lost answers (10 findings), one prepared a maths lesson on the whiteboard (12 findings). The worst: pupils could not write on a worksheet they were given, one Undo took back many strokes, an eraser could delete the worksheet, and "Turn in" said that it failed when it had worked.

**Debate: "Show me again" and "Write on your copy"** (one round, three separate reviewers, each asked for a verdict)

| Who | Position | What came of it |
| --- | --- | --- |
| Teacher | Build. At nine in the evening a pupil has the answer, not the order. One press for each line, because every pause is wrong for someone | "Next step" is the main button, nothing goes on by itself |
| Designer | Build it small. No speed, no slider, no second mode for reduced motion. "Again" presumes they saw it live | "Step by step", "Once more", "Show all" |
| Architect | Order is there, times are not. Never cut the live drawing: use a second one over it. Drop starting from a stroke that was touched | A drawing of its own over the board. Starting from a stroke was dropped |
| Sceptic and privacy | It could show an answer that was covered on purpose. A copy needs its own way in with its own checks, one for each student, with a size | Filled shapes are there from the start. `copyWorksheet` apart from `copyBoard`, a fixed id, 10 MB |

**Built.** See D-071.

**Attack on the result.** One reviewer, 10 defects, 9 of them proved, all fixed:

- An old one, worse than anything new: deleting several strokes at once deleted neighbours in the shared list. After "send to back", or after two people drew at the same time, those were other strokes, for everybody.
- After Rejoin with the microphone switched off, a return that was still on its way could take the person in with it on.
- Two tabs of one person threw each other out in turns.
- A passcode changed after a lost answer was ignored.
- A second copy of the same worksheet could not be brought into a call.
- A pen with a background colour, fractions, a slow pen lift, Escape and focus in the step view, "Earlier messages" with nothing behind it, and a copy taken too early.

**Tried by hand.** The connection of a running call was cut for 47 seconds until it dropped. It came back by itself, still muted.

**Turned down.** Starting a step from a stroke that is touched (needs its own way of finding strokes, and hides a rule), frozen worksheets for the whole class, turning off preloading of links in lists (each page would open later for everyone to save the server a little).

**Left.** Page arrows and marks on boards with several pages (done in round 12), formulas, following what another person looks at, drawing with only a keyboard.

### Round 12, 2026-12-23: several pages, and looking before restoring

**Why these.** They were the two weakest things that the teacher's review of round 11 had left: a worksheet of four pages was a strip that nobody could read, and restoring an old version was a jump in the dark.

**No debate was held.** Both are small, can be taken back, and add nothing that people have to decide.

**Found while building.** A restore went ahead when saving the current whiteboard had failed (`typeof null` is "object"). And the picture that teachers mark was four by three, so four pages took up a sixth of its width.

**Attack on the result.** One reviewer, 7 findings, 4 proved: whoever reads with the keyboard was thrown back to where the teacher draws, the page buttons covered "Scroll back to content", two pages with working beside them were still a strip, the focus went to the wrong version, "Back" during a restore looked like stopping it, and short pages lost their buttons when they were loosened. These six are fixed. The seventh (older marks on tall whiteboards move) touches test data only and is written down in D-073.

**A test that failed** showed that round 11 had changed "Leave this class" without its test in `kept-work.spec.ts`. The test follows the new question now.

**Added last.** A button back to the drawing for whoever only watches and scrolled away.

**Left.** Formulas, drawing with only a keyboard.

### Round 13: what others charge for, 2026-12-24 (D-083)

- **Asked:** bring in everything that comparable products sell as premium. **Rule:** free for everyone, nothing that costs money to run, nothing that watches people.
- **Chosen:** see D-083. **Turned down:** AI summaries, group conversations before a safety debate, length of stay in attendance, cloud recording.
- **Found on the way:** a page redrawn after a refusal can take the reason away with it (a booking page that closed), so it is not redrawn then. A deleted message has to vanish from its answers too, so an answer looks its question up instead of copying it. A message that goes out by itself must not mark the other person's words as read.

### Premium whiteboard, 2026-12-24 (D-087)

- **Asked:** all that others sell as premium, and more. **Danger:** a toolbar with 25 new buttons that the owner's father, 68, cannot read. **Chosen:** two words, "Add" and "Together"; the drawing tools stay as they were.
- **Who may start a vote or a timer?** Everybody would mean chaos in a class of 30. Only whoever leads the board.
- **Where do votes live?** In the document they would be stored, and people who may only look could not vote. Beside the document they vanish by themselves.
- **Found while trying it with two people:** opening a board by its address failed on the server; new things landed under the toolbar; undo took back two steps; the second note did not open for writing; a vote could start with no note on the screen; "Show" on a cover could not be undone. All repaired, and the main ones have a test.

## Security and admin

### Round 1, 2026-12-23: closing the holes

**Audit.** Four reviewers with separate jobs (sign-in and sessions, permissions, reliability, Admin design) read the code, and where they could, attacked a local copy. The structure was sound: every page and action checks who is asking. The gaps were in what happens between checks: parallel requests, access that outlives the permission behind it, and paths around the front door.

**What an attacker could do before this round**

| Finding                                                                                                                   | Now                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Send a `next-router-prefetch` header and skip the proxy, and with it the security headers and the Admin address allowlist | The proxy runs for every page request                                                                                             |
| A paused person could finish onboarding again and become active                                                           | Onboarding refuses anyone who is not waiting for it, checked in the same database statement that writes                           |
| Guess sign-in and Admin codes without limit by asking for new ones, or race the counter with parallel requests            | Tries are counted before they are checked, in one database statement, for each address and network                                |
| Lock someone out of sign-in by requesting codes for their address, or replace the code they were about to type            | Limits count the network asking, a browser used before has its own allowance, and asking again sends the same code while it lasts |
| Fake `X-Forwarded-For` to get a fresh allowance on every request                                                          | The address is read from the right, past our own proxy only (`TRUSTED_PROXY_COUNT`)                                               |
| Call sign-in endpoints we never use, for example to rename an account without our checks                                  | Only the endpoints Connect uses exist                                                                                             |
| Learn who is staff, who has an account or who is under 18 from different error messages                                   | One answer for every refusal                                                                                                      |
| Keep co-host powers after losing the teacher role, and stay in the class call after being removed                         | Roles are worked out from the class on every request. Removal deletes the place, ends the call connection and closes the boards   |
| Keep a whiteboard or call open after being paused                                                                         | Both are closed at once, and checked again every minute                                                                           |
| Un-pausing a 12-year-old counted as a parent's approval                                                                   | They go back to waiting for the parent                                                                                            |
| Cancel a deletion that staff had started                                                                                  | Only staff can stop it                                                                                                            |
| Change homework on a whiteboard after handing it in                                                                       | Read-only until the work is taken back                                                                                            |
| Send any amount of data to a JSON route, or thousands of invitation emails                                                | Bodies are cut off while reading. Invitations are counted by recipient                                                            |
| A database restart stopped the whiteboard server                                                                          | Lost connections are logged and replaced                                                                                          |

**Debate.** The plan went to an architect, a security engineer, a designer and a skeptic before any code.

| Proposal                                                            | Challenge                                                                                            | Outcome                                                                                           |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| End access by adding a "disconnect" call wherever access is removed | Architect: someone will forget one, and a lost request leaves the person in                          | Both: the call for speed, and a check every minute that compares who is connected with who may be |
| Very short media passes and a new room after each removal           | Skeptic: it breaks reconnecting on weak school wifi, for everyone, to stop one person                | Rejected                                                                                          |
| Hash-chained audit log                                              | Security: whoever can rewrite the rows can rewrite the chain; it impresses and protects nothing here | Dropped                                                                                           |
| Recovery codes for Admin                                            | Skeptic: one owner, one more secret to lose; the server already has `admin:invite-owner --force`     | Dropped, belongs in the runbook                                                                   |
| Passkeys now                                                        | Security: they are tied to the web address, and Connect does not have its permanent one              | Wait for the domain                                                                               |
| Redis for limits                                                    | Architect: one more service on a free server for counters Postgres handles in one statement          | Postgres table `rate_bucket`                                                                      |
| Remember roles when people join a call                              | Security: that is how removed teachers kept their powers                                             | Only a co-host the host picked by hand is stored                                                  |

**Checked.** New unit tests for roles, account states, addresses, body limits and the whiteboard server. `e2e/hardening.spec.ts` replays the attacks against the running app, including a real call where only the database says someone was removed.

**A fresh reviewer then attacked the result** and found eleven more problems, reproducing most of them. Three claims in the first version of this log were wrong because of them, and are true only now.

| Finding                                                                                                                                                                        | Now                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| The minute check looked only at a person's place in the call, so people stayed in calls of archived classes, and a deleted class's call carried on where nobody could reach it | One rule for "is this meeting open" is used for joining, boards and the check. Deleted meetings are remembered for an hour and their rooms closed |
| Joining and being removed at the same moment could leave the removed person in                                                                                                 | The place is checked again after it is taken (0 of 60 rounds, was 3 of 60)                                                                        |
| Strangers on several networks could still use up all of someone's sign-in codes for the hour                                                                                   | A browser that has signed in as that person before has its own allowance. The same for Admin. An IPv6 connection counts as one network            |
| Nobody, staff included, could stop a deletion that staff had started                                                                                                           | "Keep the account" in Admin, with a reason, in the audit log                                                                                      |
| A friend with the link could change handed-in homework, and a student who left the class lost control of their own board                                                       | Locked for everyone while it is handed in, free again when it can no longer be taken back                                                         |
| A teacher who handed over a class kept its meeting whiteboard                                                                                                                  | It moves to the new owner                                                                                                                         |
| Fixing the time of a 200-person meeting twice in a day hit the invitation limit                                                                                                | Only new people count; one meeting can be changed 20 times a day                                                                                  |
| Two tabs could tell someone they had been removed when they had not                                                                                                            | The answer comes from what the database says                                                                                                      |
| One failing job stopped the ones after it, the access check included                                                                                                           | Each job runs on its own                                                                                                                          |

**Left open on purpose**

- Someone can still use up the five tries on a code for an address they know, so that person has to ask for a new one. Someone new to Connect, or on a new device, can still be kept waiting up to an hour by a determined stranger on many networks. Tying codes to the browser would stop it, and would stop people reading the code on their phone and typing it on another device from a fresh page. To be weighed again with passkeys.
- For the owner: may adults send meeting invitations by email to people under 18 they share no class with? Today they can, as in every calendar. Messages and calls between them are blocked.

### Round 2: keep working when something breaks

**What we found first.** Every email was sent inside the request that caused it, and forgotten if the mail server did not answer: a 200-person invitation could take minutes, and a restart in the middle lost the rest. Alerts were marked as told before they were sent. A failed `pg_dump` was compressed and kept as a good backup. There was no error page at all, only the framework's blank one, and nobody would have known that people saw it. A database password with a "/" in it, which our own instructions could produce, stopped the app from starting.

**Debate**

| Question                                           | For and against                                                                               | Decision                                    |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------- |
| A queue service (Redis, or a hosted one) for email | Architect: another service to run, back up and pay for, for a few hundred emails a day        | One Postgres table                          |
| Put sign-in codes in the queue as well             | Skeptic: someone is looking at the screen. Security: it would store codes                     | Sent directly, only the outcome is recorded |
| What to do at Gmail's 500 emails a day             | Skeptic: one big school invitation would lock everyone out of sign-in until tomorrow          | Other email stops at 80 percent of the day  |
| Keep the sent emails, to answer "did it arrive?"   | Security: a copy of everything people wrote to each other                                     | Kind and time only, for 7 days              |
| Trust that the backup works                        | Skeptic: a backup nobody has restored is a hope                                               | A test restore every week, with an alert    |
| Send error details to an outside service           | Security: messages can hold names and links, and it is one more company to name in the policy | Our own count, by route and class           |

**Checked.** `e2e/email.spec.ts` starts its own copy of the app with a mail server that refuses, stalls and runs out of quota. The backup script ran against a real Postgres with a wrong password and with a damaged schema. The whole production setup was built and started in Docker, which showed one more mistake: the first backup ran before the tables existed, so a new server would have had an empty copy for its first day. It now waits.

**A fresh reviewer then attacked the result** and proved ten problems. We replayed the reviewer's scripts after fixing them.

| Finding                                                                                                  | Now                                                                                          |
| -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Failed tries used up the daily email limit: after a two-hour outage nothing went out for most of a day   | The limit counts what was really sent                                                        |
| The limit started afresh at a fixed time, so twice as much could go out around it                        | Any 24 hours, as mail providers count                                                        |
| Backups could not be copied off the server by the person our own steps name                              | They belong to that user, and nobody else can read them                                      |
| The "backups are late" alert closed itself after 14 days, and never opened when backups had never worked | The last good result is kept, and a server that should have backups says so when it has none |
| Two mistyped addresses raised "Email is not going out"                                                   | A bad address says nothing about email                                                       |
| When the provider refuses our own sender, every waiting email was thrown away                            | It is kept until the setting is right                                                        |
| A mail server that confirms slowly got the same email every hour for three days                          | Two minutes of patience, the same message number on each try, three tries at most            |
| "Cancelled" could arrive before the invitation it cancels                                                | A newer email about a meeting replaces the waiting one                                       |
| A test restore that could not start told nobody                                                          | It is recorded as failed, and a missing one is noticed                                       |
| A stopped copy stayed on the disk for good, and the restore steps would send old email again             | Removed at the next run; the runbook says what to do                                         |

### Round 3: an Admin that says what needs you

**What we found first.** The old first page was eight totals. An owner opening it on a phone at night learned how many accounts exist, not whether anything was wrong. Acting on a report meant opening another page and losing sight of the report. "Close" recorded nothing: not what was decided, or why. Erasing an account also erased every report about it. Nothing in the product used the feature flags page. Tables scrolled sideways on a phone, and about 20 audit events showed as codes.

**Research**

- [Moderators' work on Reddit](https://arxiv.org/html/2509.07314v2): 84 percent leave the queue to find context, and items that vanish after the first action break cases that need two. So evidence, history and actions are in one place, and a decided case stays where it was.
- [What a dashboard should show](https://dev.to/miran969/the-dashboard-should-show-what-needs-attention-not-everything-545p): open items first, ordered by urgency, and not everything in red.
- [Google's monitoring chapter](https://sre.google/sre-book/monitoring-distributed-systems/): every alert should ask for an action. Each of ours now says which.

**Debate**

| Question                                          | For and against                                                                                                | Decision                                                          |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Tiles and charts on the first page                | Designer: what every generated dashboard looks like. Skeptic: no number there changes what the owner does next | One sentence, then a list of things to do. Totals moved to Usage  |
| A status light for each service                   | Skeptic: green when nobody checked is a lie                                                                    | A line for the last 24 hours, with dots where nothing was checked |
| Keep feature flags                                | Architect: built and tested. Skeptic: nothing reads them, so every switch on that page is a dead button        | Page removed, code and tables kept                                |
| Let staff turn anything off                       | Security: each switch is a way to break the product                                                            | Two: new accounts, and guests in meetings. Both need a reason     |
| Ask for the authenticator code to pause something | Security: it is needed in a hurry and is easily undone                                                         | No, reason only                                                   |
| "Mark as handled" for a service that is down      | Skeptic: then Admin says that all is well while calls do not work                                              | Not offered. It clears when the service is back                   |

**A fresh reviewer then read the result** and found twelve problems. All are changed.

| Finding                                                                                     | Now                                                                   |
| ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| "Nothing needs you" could be wrong: the page trusted a job that does not check the services | It trusts only the check itself, and says so when that stops or fails |
| A scheduled or class meeting that staff ended could be opened again seconds later           | The link stays shut for 24 hours, for the host too                    |
| Guests who had left could come back while guests were paused                                | Only someone in the call at that moment counts                        |
| A handled alert came back five minutes later and was emailed again                          | It stays handled while it is the same event                           |
| The page that refreshes itself kept Admin signed in all day                                 | It stops after ten minutes without use                                |
| Security listed devices that were already signed out                                        | The same rule decides both                                            |
| A second report about a paused person could only be closed as "no action"                   | "Keep paused"                                                         |
| A wrong decision could not be taken back                                                    | "Take back this decision", in the audit log                           |
| Five hundred older reports could hide a child's                                             | Urgent reports are loaded on their own                                |
| A slow video server held up the whole page                                                  | Three seconds, then "unknown"                                         |
| Signing up with Google while paused ended on a bare error page                              | Back to the sign-in page, with the reason                             |
| "Fine, but unchecked", and a heading that screen readers did not see as one                 | Reworded, and a real heading                                          |

The website thread checked its own security claims against the code and found three more: staff could see whole call codes, which are also the way in; a test that would have let a meeting title through; and opening the people list or the reports left no trace. All three are closed.

**Left open on purpose.** A host whose call was ended can start another one. Pausing the account is the answer to that, and the page says so.

### Round 4: attack what the app track built, and what arrives all at once

**How.** Both branches were joined in a separate copy with its own database, and attacked with real accounts through the real addresses.

**Found in the new app features** (sent to that track, fixed there):

| Finding                                                                                                | Shown by                                                  |
| ------------------------------------------------------------------------------------------------------ | --------------------------------------------------------- |
| Meeting notes: someone who came a month ago and came back today could read every day in between        | Replay: the secret note of a day they missed was returned |
| Asking to join again made a person's earlier notes disappear, for good once the host ended the meeting | Replay: 200, then 404                                     |
| A co-host could delete entries of days they may not read                                               | Reading the code                                          |
| Two addresses had no limit                                                                             | 300 writes in 1.4 seconds                                 |
| Work could change in the moment it was handed in                                                       | Reading the code                                          |

Search, invites by name (addresses stay hidden both ways), private drafts and board copies held.

**Found in our own code:**

| Finding                       | Before                                                                                          | Now                                                                                                          |
| ----------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Zero character in any text    | Error page, and enough of them would send the owner an alert                                    | Dropped, saved normally                                                                                      |
| Files sent at the same moment | Each counted the same free space, so the 500 MB limit could be passed                           | Two of four fit, two are refused, as they should be                                                          |
| "Download my data"            | The whole account in memory several times over, and requests sent together all passed the limit | A 400 MB account adds about 300 MB at the peak and finishes in 6 seconds here; the second request is refused |
| A report from a child         | Waited until the owner opened Admin                                                             | Emailed within about 5 minutes, without names or content                                                     |

**Debate: how to tell the owner about reports.** Three ways were weighed. An alert for each report could be used to flood the owner. An alert on the Today page would show the same thing twice, because reports are already there. Chosen: an email only, at most one an hour for reports to read first and one a day for the rest. A report that had to wait is sent when its turn comes.

**Fresh review.** A reviewer who had not seen the work traced both branches and reported nine points. The most serious are in the app track and were sent there: the yearly clean-up would delete a weekly meeting that is still used, and someone taken off the guest list could still read its notes. In our own code: a file whose second saving step failed stayed invisible and used up space for good. The hourly clean-up now removes files that belong to nothing after a day. The zero character is also dropped when a request is read, so text that is compared later matches what was stored.

### Round 5: a school's worth of people

**How.** A copy of both branches with 20,000 people, 500 classes of 200, 800,000 pieces of work, 1 million messages and 100,000 meetings. Every main page was opened five times as a teacher, a student and the owner, and the database wrote down each slow question.

| Finding                                                                                                                                                 | Before                                               | Now                                                                                             |
| ------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Home and Meetings counted the invitations of every meeting in the database, because Prisma turns `_count` on a relation into a count of the whole table | 0.7 seconds, growing with every meeting anyone makes | 0.04 to 0.13 seconds                                                                            |
| A class page sent 100 posts with all their comments, and older posts could not be reached at all                                                        | 1.6 MB                                               | 0.4 MB, 25 posts at a time                                                                      |
| Under a post with more than 200 comments, new ones did not show                                                                                         | Newest hidden                                        | Newest shown                                                                                    |
| The list of handed-in work loaded every student's whole answer                                                                                          | All answers                                          | Only what the list shows                                                                        |
| Admin, Reports: one page with every case                                                                                                                | 36,000 pixels tall with 40 people reported           | Ten people on a page, three reports for each and the rest folded, a child's report never folded |
| Drawing a small picture of a very big whiteboard stops the server                                                                                       | 0.36 seconds for everyone, each time                 | Sent to the app track                                                                           |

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

| Question                                    | Views                                               | Decided                                                                                                              |
| ------------------------------------------- | --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| When is a call over, if nobody presses End? | When the last person leaves; after a gap            | After 15 minutes with nobody there. A shorter gap would forget a class during a network failure                      |
| Someone removed last week                   | Security: stays out. Teacher: a lesson is not a ban | They wait in the lobby until the host lets them in, whatever the settings, and see nothing of the meeting until then |
| Who may pass a lock?                        | Nobody; people let in already                       | People already let in. A lock is about new people                                                                    |

**Reviewed before handing over.** Seven findings, all fixed: the notes opened again for someone removed, leaving the class and joining again was a way around asking first, a person who was denied could copy a board from the day they were kept out, and opening an old link moved the date of everyone's past meeting to today.

**Also fixed:** people hear when a meeting moves or is cancelled, students hear the answer to their request to join a class, the deletion notice is on every page, the invitation says that a passcode is needed, and names with accents open correctly in Excel.

**Where it is.** The passcode fix is on this branch. The rest builds on the app track's new call code and was handed to it as a patch.

**Learned:** a test that ends on "the button is there" proves nothing about the button.

### Round 8: Admin, seen for the first time

**How:** a fresh agent played the owner and did ten jobs in the running app, on a laptop and a phone: a child's report and a change of mind, a parent who asks what we have on their son, strangers in calls, "no code arrives", "what did I do last Tuesday", a lost laptop.

**Worst finding:** pausing someone, taking it back and closing the report left the person paused, and the page said "Closed without action". The owner would have believed it was fixed.

**Debate (security engineer against skeptic):**

- _Backup codes._ The engineer wanted eight printed codes that replace only the emailed code, so the owner can act while email is down. The skeptic pointed at the server command, which already signs in without email. Decided: no codes. The runbook now names that case.
- _A line of weekly active people._ The skeptic checked: there is no data for it, and collecting it needs a policy change. Dropped. This month beside last month instead.
- _What staff may see about one person._ The first idea was counts of classes and messages, to answer a parent. The policy says staff never see those. Dropped for a text to copy that tells people how to download everything themselves.
- _Optional reason._ Only for pausing a feature, where seconds matter. Accounts and calls still need one.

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

### Round 14: what can people lose here without being told?

**Question.** A fresh engineer got the code and one question: how would someone's work disappear, or the server stop, with everything looking fine?

**Found, each proved on a running copy (7).**
- A co-teacher deletes their account, and the class loses every assignment they set, with what students handed in and their grades. The database did what it was told: assignments belonged to a person.
- The whiteboard says "saved" when the sync server has it. If the database refuses at that moment, nobody tries again until the next stroke, and when the last person leaves the board is dropped from memory.
- 30 full copies of a big whiteboard and 14 full backups on the same disk. When it is full, the health check still says "ok", because reading works.
- Two teachers with the same page open: the second "Return" replaces the first grade, and nothing remembers that there was one.
- The free video plan is used up by four lessons of 25 people. Nobody would know until calls stop.
- A school whose calls all fail sits behind one address, and one address was never enough for an alert.
- The update command on the server would have asked GitHub without its key.

**Argued with myself on three points.** Whose is an assignment? The student's grade hangs on it, so it is the class's, and an erased person's name must not stay on it: it goes to the owner of the class. Their announcements are their own words, so those go. Should a full disk be found by writing something at every check? The jobs write every minute already: if they stop, that is the sign, and only a monitor outside can still call the owner. Is a stopped job enough to call the site "down"? On the real server yes, and the update script now looks at the database alone, or it would undo a good update.

**Better than before, not only safer.** Whiteboard versions used to reach back five hours of drawing. Now the same 30 reach back to the first one.

**Taken apart by a new reviewer (12 findings, 10 fixed).** It ran the pieces instead of reading them. "Reach back months" was not true: with an hour of drawing a day the first version kept 24 days. It now drops the version whose neighbours are closest, and a test draws for half a year. A board over 50 MB still said "saved". The copy for the class came with the teacher's private drafts. An alert about drawings at risk would have closed itself at the moment the server died with them. The weekly test restore needed as much disk as the database and never asked. Feedback sent to the wrong child would have stayed in that child's download for ever. And the class page promised that a co-teacher takes over who was leaving too.

**Left.** Meeting notes that others wrote go with the host's account (the page says so). A class owner's space includes files they were left with.

**What a test forced.** Every kind of alert must have advice in Admin. The test for that failed until the three new ones had it.

### Round 15: before the first real server

**Two questions to two fresh people.** One followed `docs/GO_LIVE.md` as a beginner, with every command checked against the files or run. One got an ordinary account and was asked to take everything from everybody.

**The attacker** found no way to read or change another person's data. Grades, invitation links, blocks and the new join button held. What did not hold is what everyone shares (D-070): with one account the day's email, the month's video or the disk could be used up. Also: a class could hear "will be deleted" about a class that stays, or hear nothing about one that goes, when the co-teacher left after the owner.

**The beginner** got stuck or was misled in 12 places. The worst: "version X is online" was printed when no one outside could open it, a domain typed with https:// passed the check, the backups belonged to somebody else so copying them failed every night, email looked green before one was ever sent, and changing the database password as the runbook said would have taken Connect offline.

**Argued.** Should one host have a daily limit of video minutes? The attacker says yes. The teacher says: three lessons of 25 people are a normal day, and a call that ends by itself in the middle of a lesson is worse than the attack. No limit. Alerts, and a pause in Admin.
Should email over the allowance wait instead of being left out? No: it would arrive the next day as old news, and the app already has it.

**Found on the way.** The HTTPS server refused uploads over 25 MB, and the app allows saved whiteboards of 50 MB: large ones could never have been saved in production, only here. That is what having two places for one limit does.

**Left.** A flood of invitations could push real meetings out of the newest 500 that Home reads. With 20 a day from one person this takes many accounts. An invitation email that is forwarded lets the receiver answer for the person invited, which its page says.

**Taken apart by a third person (10 faults, all repaired).** They were asked to argue from three chairs. From the teacher's: the new allowance would have stopped a teacher with 28 students from moving a lesson, after grading. The safety of everybody's email was paid for by the person it was meant to protect. From the attacker's: reminders to oneself, due work and cancelled meetings did not count, and one parent and child could empty the reserve made for parents. From the engineer's at night: news for a class was sent before a removed member lost access, so a fault there would have left them in. The lesson is the first one: work out an ordinary busy day in numbers before choosing a limit.

### Round 16: a private test that is really private

**Question.** What is missing on the owner's first day online? Not a feature for users: a door. Whoever found the address could make an account, or, with the pause, nobody.

**Argued by four.** The owner: I want to ask 30 people and nobody else. The teacher: my class must get in without the owner typing 28 addresses. The attacker: a class code will be on the internet within a week, and if the refusal comes before the emailed code, I can find out who was invited. The skeptic: this is a guest list, not a wall, so keep it small. Decided (D-072): a list in Admin, plus people a member invites by email. Codes and links do not count, and the answer comes only after the code was right.

**Turned down.** Switched on from the start: whoever sets up Connect would stand before a closed door. The go-live guide closes it instead.

**Taken apart by a fresh reviewer (9 faults, repaired).** The two worst: after restoring a backup, everybody who had joined since would have been refused, and nobody would have known who they were. And a slip in the birth year used the invitation up for good. Also: a guest was offered an account after the meeting and then refused; "sent" stood beside email that was still waiting; addresses copied out of a mail program were refused; the guide had the owner invite testers before backups and email were tested.

**Not done.** Asking "are you sure" before opening to everyone: it can be undone with one press, and the audit log has it. Today reminds the owner when people are invited and the door is open.

**Found on the way.** Two tests failed once on a phone screen. Cause: two runs of the clean-up erased the same account at the same moment, and the second reported a failure. Harmless, but during an update it would have raised an alert. The second now sees that it is done.

### Admin after the owner's feedback, 2026-12-23 (D-076)

- **Said:** the first page of Admin "looks entirely AI". **Agreed:** a sentence as the headline, coloured side bars and one narrow column are what generated pages have in common, and they waste a wide screen.
- **Chosen:** the form of the consoles that people already know: menu, search, a work list, tables. **Turned down:** tiles with big totals, which say nothing about what to do.
- **Found on the way:** rows made by a component of their own got no column names on a phone and no table roles, so rows are made by functions.

### Profile photos: the safety debate, 2026-12-24 (D-092)

- **For:** a call or a class list with faces is easier to read, most of all for an older person. Every product of this kind has it.
- **Against:** children from 12 use Connect. A child's face beside a full name and a class is what a stranger collects, and a photo can be used to bully.
- **Decided:** adults only, seen only by signed-in people who already have something to do with them. Children lose nothing they had: initials on their own colour stay.
- **Turned down:** photos that a teacher approves (work for the teacher, and an approved photo is still a child's face), cartoon pictures for children (nice, not needed), the photo from a Google account (nobody asked for it to be shown here), photos on the page before joining a meeting (a link can be passed on).
- **Attacked in the tests:** a stranger asks for the photo by account id, a child sends one directly to the server, a photo of a child already in the database, half a picture, a PDF named as a picture, a picture small to send and enormous to open, words hidden in or behind the picture, the exact address without being signed in, adding again after staff removed it.
- **A hole found on the way:** Google lets people add an address without confirming it, and signing up with such an account would have made an account in someone else's name. Closed (D-091).

### The first lesson, 2026-12-25 (D-095)

- **Asked:** what stops a 68-year-old teacher ten minutes before the first online lesson? Three answers: an empty whiteboard, not knowing whether the microphone works, and not knowing what a student sees.
- **Chosen:** boards that are ready to teach from, and a call one can fail in. **Turned down:** a tour with arrows, which people close, and a film to watch, which proves nothing about their own microphone.
- **The teacher's chair:** three questions at the end of a lesson are used up in one lesson. Hence practice questions with new numbers. **The skeptic's:** a wrong answer on a covered card is worse than no card. Hence no AI, and a second way of solving every question in the tests.
- **The student's chair:** after the call the board was gone for anyone without an account. Asking them to sign up for it would be a toll. Hence the PDF, made on their own device.
- **Not proven:** none of this was tried on a real phone, in Safari, or by a teacher. The lessons and questions should be read by one.

### The day after

- The meeting list said "nobody else came" although a guest had been there. Guests are forgotten when a meeting ends, so nobody can know that: the list now says nothing.
- The small picture of a whiteboard showed the last page of a ready-made lesson. It now shows the page that was worked on last, and the first one when they came together.
- The link of a meeting that is over led nowhere. The host now gets to the notes and the whiteboard, and others are told whom to ask for a new link.
- Tests left about 130 browser windows open, and the overload made other tests fail. `e2e/test.ts` closes them after each test.

## The new look (2026-12-25, D-097)

**Asked.** A new look by noon, a company's words instead of a blog's, and a film that plays by itself.

**Found.** The website, the sign-in and the app looked like three products. The website showed drawn pieces of the app that were kept in step by hand. Error messages came in six styles.

**Debated.**

| Question                                     | Outcome                                                                                                                    |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Drawn pictures of the product, or recordings | Recordings of the running app. They cannot promise what is not built, and a changed screen is filmed again by a script.    |
| A page for everything, or one per product    | One per product. Each has a name, a line, a recording, a sample to try and a list. Its numbers are compared with the app.  |
| Colour for classes                           | A deep colour of its own at the top of a class. Brown was dropped after seeing it on the website; plum took its place.     |
| Films that begin empty                       | A whiteboard film began with a white page, so a row of them looked broken. Each begins with its result, then shows how.    |

**Found while filming.** The label of a recording lay on top of the whiteboard's heading and hid "All changes saved": it now stands above it. "Up to" broke over two lines beside a graph's sliders. Home could be scrolled sideways at 320 px.

**Tried in other browsers.** Safari's engine and Firefox, website and app, a whiteboard and a lesson replay with sound. One fault, older than this night: Safari never says that a whiteboard's letters have arrived, so every note stayed in a stand-in font until somebody touched it (`components/board/letters.ts`). Not tried: a real iPhone, iPad or Mac.

## Weak spots (2026-12-25, D-098)

**Asked.** Find more, and clean again. So nothing new was planned: Connect was attacked, and what broke was mended.

**How.** The connection cut after twelve minutes, a laptop asleep for four, a network that blocks calls, ten people in one call, the database gone while somebody draws, answers of the server that get lost, a school with 60,000 messages, letters twice as large on a screen of 320 pixels, and three people who press at random in the same call.

**What random pressing found.** The page of one person stopped answering. The cause was a blurred background on a computer without a graphics chip. Reading that code showed something worse: with a saved background, the real room was sent first, and a background chosen for one call was gone after a lost connection.

**Debated.** What to do when a background is too heavy. Turning only the background off keeps the person in the picture, and shows the room they meant to hide. The video goes off instead, and they decide.

**Turned down.** Asking people to wait or to close programs (they are in the middle of a lesson), and making the blur worse step by step (a picture that is nearly blurred hides nothing).

**Not proven.** A real iPhone or tablet, and a real slow computer: slowness was made by keeping the page busy.
