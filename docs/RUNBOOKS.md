# Runbooks

> Status: Phase 17 draft, 2026-12-21. Connect is not hosted yet, so steps that name a hosting console are written generically. Fill in provider names and links once hosting is chosen (D-OPEN-08). Test each runbook once on staging before launch.

Where to look first, for every incident: **Admin, Today** (`/admin`) lists what needs you and what to do. **Admin, Operations** (`/admin/operations`) shows services, background jobs, open alerts and pages that failed. Uptime monitors call `GET /api/health/ready` (each service's state, 503 when the database is down). Application logs are one JSON object per line with `level` and `event` (`job_failed`, `alert_opened`, `not_ready`, ...), without personal data.

## 1. The app is down or very slow

1. Check `/api/health` (is the app answering at all?) and `/api/health/ready` (which service is not).
2. If `/api/health` fails: check the host's deploy log for a failed release and roll back to the previous release. Check that required environment variables are set (the app refuses to start with invalid settings and says which one).
3. If only the database is down: follow section 3.
4. Post a short note on the status page (it shows live checks; manual incident notes come with hosting).

## 2. Video calls fail (LiveKit)

1. Admin, Operations, Services: "Video calls (LiveKit)" says "Not answering", and an alert is emailed within 5 minutes.
2. Check the LiveKit Cloud dashboard (or the self-hosted node: process running, UDP ports open, TURN reachable).
3. People already in calls lose media; meetings and chat history are not stored, so nothing is lost. Once LiveKit answers, people rejoin from the same link.
4. If LiveKit credentials were rotated, update `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET` together and redeploy.

## 3. Database problem or restore

1. Admin may not load. `/api/health/ready` returns 503 with `database: down`.
2. Check the provider's status and connection limits. A full connection pool usually means a stuck release: roll back.
3. Bring it back from our own backups (single server, `deploy/`). Run everything in the `connect` folder on the server. First a short name for the long command, for this window only:

   ```sh
   dc() { docker compose -f deploy/compose.yml --env-file deploy/.env "$@"; }
   ```

   1. See the backups, newest first: `dc exec backup sh /restore.sh list`. One that is much smaller than the others is probably of an empty database.
   2. Load one next to the current database: `dc exec backup sh /restore.sh load FILE`. It says how many people, meetings and classes are in it, and the last thing that happened. Nothing has changed yet: to try another one, load that instead.
   3. Stop what writes: `dc stop web worker collab`. People see that Connect is not reachable.
   4. Use the backup: `dc exec backup sh /restore.sh switch`. Read what it says.
   5. Start again: `dc up -d`. This also brings an older backup up to date with the current version. Use `up -d`, not `start`.
   6. Sign in to Admin and look at Operations. Then make a fresh backup: `dc exec backup sh /backup.sh once`.
   7. If it was the wrong one: `dc stop web worker collab`, `dc exec backup sh /restore.sh undo`, `dc up -d`. What people did since the switch is then gone from Connect.
   8. After a week without surprises: `dc exec backup sh /restore.sh clean`. It removes every database that is not in use. They hold people's data, so do not keep them longer than needed.

   **What happens to everything since the backup.** Messages, classes, boards, files, new accounts and everything else people made since then are gone. Decisions are kept, because the script reads them from the database it replaces: accounts erased or marked for deletion, pauses, parents' answers (also taking permission back), finished sign-ups, devices signed out, blocks, reports, people removed from a class, board or meeting, reset class codes and links, staff and authenticators, paused features, unsubscribed email, deleted messages, and the audit log. Posts, comments and materials that were deleted since then are back.

   **If it says that something could not be read**, that part of the old database is damaged and the decisions in it are lost. `session`: everyone signs in again. `user` or `audit_event`: check Admin, Audit log and your email for accounts you paused or erased, and do it again before you tell people that Connect is back. `staff_member`: check Admin, Staff.

   **If the restore is meant to undo those decisions**, for example accounts erased by mistake, use `switch --as-is` instead. Nothing is carried over, everyone signs in again, and every erasure and pause since the backup is undone, also the right ones.
4. With a hosted database instead: use the provider's point-in-time recovery to a new database, check it, then point `DATABASE_URL` at it and redeploy. Never run `prisma migrate reset` against a shared database.

## 4. Whiteboards do not sync

1. Services: "Whiteboards (sync server)" says "Not answering".
2. Restart the sync server (`apps/collab`). Boards are saved in the database every few seconds, so at most the last seconds of drawing are lost. When Operations says that whiteboards are not saved yet, do not restart it: see the table in section 6.
3. Check that `COLLAB_SECRET` matches on both the app and the sync server, and that `APP_URL` on the sync server is the app's address (board connections from other origins are refused).

## 5. Background jobs are late or failing

1. Services: "Background jobs" says "Late" (no tick for 5 minutes) or the job table shows an error.
2. Check the scheduler that calls `POST /api/jobs/tick` every minute (`npm run worker` or the host's scheduler) and that it sends the same `JOBS_SECRET`.
3. Jobs are safe to run again: reminders, alerts, retention and the daily summary each claim their slot in the database first.

## 6. An alert arrived

| Alert | What to do |
| --- | --- |
| Failed Admin sign-ins | Check Admin, Security for the networks involved. If it is not you, consider setting `ADMIN_IP_ALLOWLIST`. Your account stays safe without your authenticator. |
| Admin sign-in from a new network | If it was not you: sign out your other devices (Admin, Security), rotate `BETTER_AUTH_SECRET` only if you suspect server compromise, and review the audit log. |
| Many data downloads | Each download needed a fresh sign-in. Look for a pattern in the audit log (`data_exported`); a compromised account may be exporting. Pause it if needed. |
| Many new accounts | Possibly automated sign-ups. Check Admin, Usage; tighten rate limits or add a challenge before launch. |
| Job failures | Section 5. |
| Email is not going out, or many emails waiting | People may not be able to sign in. Look for `email_failed` in the web logs. `EAUTH`: the app password was revoked, make a new one and set `SMTP_URL`. `5.4.5`: the provider's daily limit, wait and lower `EMAIL_DAILY_LIMIT`. `ECONNECTION`: the mail server is unreachable. Nothing is lost: waiting email goes out by itself. |
| Pages or requests failed | Look for `request_failed` in the web logs: it has the route and the code people see on the error page. If it started with an update, go back to the version before. |
| Browsers reported the same problem | Our server saw nothing wrong, so look at "Reported by browsers" in Operations: where, what, which browser. Open that kind of page in that browser. If it started with an update, go back to the version before. "A call did not connect" from many places: section 2. "A whiteboard did not connect": section 4. Anyone can send such a report, so a problem nobody can repeat may be made up. |
| The last good backup is old, or could not be restored | `docker compose -f deploy/compose.yml --env-file deploy/.env logs --tail 50 backup`. Usually a full disk. Make one now with `docker compose -f deploy/compose.yml --env-file deploy/.env exec backup /bin/sh /backup.sh once`. |
| The disk is filling up | On the server: `df -h`, then `docker system df` and `du -sh deploy/backups`. `docker builder prune -f` empties what builds left. Backups thin themselves to three when less than a quarter of the disk is free. If the database itself has grown (Operations, Storage), make the disk bigger: Oracle's free plan allows 200 GB. |
| Whiteboards cannot be saved | Do not restart `collab` or put out an update: it holds the drawings in memory and tries again every 5 seconds. Look at the disk first, then `docker compose -f deploy/compose.yml --env-file deploy/.env logs --tail 50 collab postgres`. The alert clears when all are saved. |
| Free video minutes are running out | The number in Operations is our own count; the LiveKit dashboard has the exact one. Before they are gone, either move to our own LiveKit server (`docs/HOSTING_PLAN.md`, option C) or pay for a plan and set `LIVEKIT_MONTHLY_MINUTES`. |
| The virus scanner's list is old | Section 13. |
| Service not answering | Sections 2, 4 and 13. Clears by itself when the service answers again. |

Mark each alert as handled in Operations once dealt with.

## 7. Credentials leaked

1. Rotate the leaked secret at its source (provider console), then update the environment variable and redeploy.
2. `BETTER_AUTH_SECRET` signs sessions and seals authenticator secrets: rotating it signs everyone out and requires staff to set up their authenticator again. Do it only for a real compromise.
   `POSTGRES_PASSWORD` is different: the database keeps the first one, so changing only `deploy/.env` takes Connect offline. Change it in the database first, then put the same in `deploy/.env`, then start everything again:

   ```sh
   NEW=$(openssl rand -hex 32)
   docker compose -f deploy/compose.yml --env-file deploy/.env exec postgres psql -U connect -d connect -c "ALTER USER connect PASSWORD '$NEW'"
   sed -i "s/^POSTGRES_PASSWORD=.*/POSTGRES_PASSWORD=$NEW/" deploy/.env
   docker compose -f deploy/compose.yml --env-file deploy/.env up -d --no-build
   ```
3. Record what happened and when in a private incident note. Personal data breaches may need reporting to a regulator within 72 hours (GDPR): ask counsel.

## 8. Abuse in a live meeting

1. Admin, Live calls: find the meeting by its host or the last three letters of its code, choose End meeting, give a reason. Everyone leaves every room and the link stays shut for 24 hours; the reason is in the audit log.
   If strangers are the problem in many meetings, Admin, Pause features stops guests, or new accounts, for everyone.
2. Then handle the report in Admin, Reports, and pause the account if needed.

## 9. Data requests by email

Most people use Settings, Privacy to download or delete. For requests by email: confirm the sender controls the account (reply from the account's address), then ask them to use Settings or act from Admin (mark for deletion). Answer within 30 days and note the request in the reason field.

## 10. The server is gone

You need what was kept somewhere else (`docs/GO_LIVE.md`, step 9): the newest backup, the copy of `deploy/.env`, and, if the copies are encrypted, the two `crypt` passwords from your password manager.

1. Make a new server: `docs/GO_LIVE.md`, steps 2 and 3.
2. Put the copy of `deploy/.env` back in its place, then `chmod 600 deploy/.env`. **Keep `BETTER_AUTH_SECRET` as it was**: your authenticator is locked with it. No copy? Fill in a new one (step 6 there) and follow section 11 afterwards.
3. With an `sslip.io` address the name holds the server's IP number, so it changes: put the new number in `APP_DOMAIN` and `COLLAB_DOMAIN`, in the LiveKit webhook, and in the uptime monitor. Links in old emails stop working. With your own domain, only point its DNS record at the new server.
4. Make the folder first, then copy the backup into it, so that it is there before anything starts: `mkdir -p deploy/backups`, then from your PC `scp connect-DATE.dump ubuntu@NEW-IP:connect/deploy/backups/`.
   If the copies are on Google Drive: install `rclone` on the new server, make both remotes again with the same names and the same two passwords (`docs/GO_LIVE.md`, step 9), and run `rclone ls connect-safe:` and then `rclone copy connect-safe:connect-DATE.dump deploy/backups/`. Wrong passwords show as an empty list or an error, not as a damaged file.
5. Start with an empty database, then bring the backup in: `docs/GO_LIVE.md`, step 7, and then all of section 3, step 3 here. Skip step 8 of `GO_LIVE.md`: your Admin account is in the backup.
6. What the backup cannot know: everyone has to sign in again, and people who erased their account after the backup are back. Tell them, or erase the accounts again if you know who they are. Accounts you paused since then need pausing again, and staff you removed since then need removing again (Admin, Staff). If you set up a new authenticator since then because the old phone was stolen, do section 11 at once.
7. Set up step 9 of `GO_LIVE.md` again, or the new server has no copies elsewhere.

What is lost: everything since the backup, at most a day if the copies are made daily.

## 11. You cannot get into Admin: lost authenticator, or no email code arrives

For a lost or new phone, when email is down so no sign-in code reaches you, or after `BETTER_AUTH_SECRET` changed (the web logs then say `authenticator_unreadable`). On the server:

```sh
docker compose -f deploy/compose.yml --env-file deploy/.env exec web npm run admin:invite-owner -w @connect/web -- YOUR-ADMIN-EMAIL --force
```

Open the link it prints and set up the authenticator again. The link signs you in by itself, without an emailed code. It opens Admin to whoever has it, so do not send it to anyone. The old one stops working at that moment and every open Admin session ends. Use exactly the address of your Admin account: another address makes a second owner. If someone else may have the phone, do this first and then read the audit log.

## 12. An update went wrong

`sh deploy/update.sh` says what it did, and `deploy/update.log` keeps it. Closing the window or losing the connection does not stop it: follow it with `tail -f deploy/update.log`. When the server itself goes down halfway, run it again: it first goes back to where it started.

| It says | What to do |
| --- | --- |
| "files in this folder were changed by hand" | `git status` shows which. `git stash` puts them aside |
| "only N GB of disk is free" | `docker system df` shows what uses it. `docker builder prune -f` empties what earlier builds left; the next build then takes longer |
| "it could not be built" or "deploy/.env needs a change" | Nothing changed for anyone. The lines above it say what is missing |
| "the database could not be changed" | The database undid it and the old version is still online. Do not try the same version again: it needs a fix first |
| "does not work, going back" | The old version is online again. The last 40 lines of the new one's log are above it |
| "another update is still running" | Wait for it: `tail -f deploy/update.log` |
| "does not start either" | Now people are affected. Look at `docker compose -f deploy/compose.yml --env-file deploy/.env logs --tail 100 web`, then section 1. The backup from just before the update is in `deploy/backups` |

**You see a problem after the update:** `sh deploy/update.sh back`. The database keeps its new parts; the older version does not use them. Running it again returns to the newer version.

**You changed `deploy/.env`:** `sh deploy/update.sh settings`. It checks the file first and keeps the version in use.

**What people notice:** pages wait for a few seconds. A page that was open keeps working, and never loads again by itself while someone is writing in it. A whiteboard reconnects by itself, and only when the whiteboard server changed. Calls are not touched: sound and video do not pass through this server.

## 13. The virus scanner

While it does not answer, nobody can add files; everything else works. That is on purpose: a file is never let through unchecked.

1. `docker compose -f deploy/compose.yml --env-file deploy/.env logs --tail 50 clamav`. After a start it needs about a minute to load its list.
2. Restart it: the same command with `restart clamav`.
3. It stops again and again: usually memory. `docker stats --no-stream` shows it; the scanner needs about 1 GB.
4. The list is old: the lines with `freshclam` or `database.clamav.net` say why. The server must be able to reach that address. It tries again every 6 hours.
5. Someone's harmless file is refused: the reason is in Admin, Audit log ("File refused", with the name of what was found). Ask them to save it again as a PDF.
