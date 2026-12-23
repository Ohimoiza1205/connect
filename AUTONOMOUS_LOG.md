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
| Lock someone out of sign-in by requesting codes for their address, or replace the code they were about to type | Limits count the network asking, and asking again sends the same code while it lasts |
| Fake `X-Forwarded-For` to get a fresh allowance on every request | The address is read from the right, past our own proxy only (`TRUSTED_PROXY_COUNT`) |
| Call sign-in endpoints we never use, for example to rename an account without our checks | Only the endpoints Connect uses exist |
| Learn who is staff, who has an account or who is under 18 from different error messages | One answer for every refusal |
| Keep co-host powers after losing the teacher role, and stay in the class call after being removed | Roles are worked out from the class on every request. Removal deletes the place, ends the call connection and closes the boards |
| Keep a whiteboard or call open after being paused | Both are closed at once, and checked again every minute |
| Un-pausing a 12-year-old counted as a parent's approval | They go back to waiting for the parent |
| Cancel a deletion that staff had started | Only staff can |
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

**Left open on purpose**

- Someone can still use up the five tries on a code for an address they know, so that person has to ask for a new one. Tying codes to the browser would stop it, and would stop people reading the code on their phone and typing it on another device from a fresh page. To be weighed again with passkeys.
- For the owner: may adults send meeting invitations by email to people under 18 they share no class with? Today they can, as in every calendar. Messages and calls between them are blocked.

**Next.** Round 2: email that survives a crash, jobs that cannot block each other, backups that notice when they fail. Round 3: a new Admin.
