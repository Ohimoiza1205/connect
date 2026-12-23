# Autonomous log

Work done without the owner present, one section per track. Each entry says what was argued, what was decided and why.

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
