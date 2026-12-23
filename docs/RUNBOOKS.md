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
3. Restoring from our own backups (single server, `deploy/`), newest first: stop what writes, `docker compose -f deploy/compose.yml --env-file deploy/.env stop web worker collab`, then
   `docker compose -f deploy/compose.yml --env-file deploy/.env exec backup sh -c 'ls -1t /backups'` to pick a file, and
   `docker compose -f deploy/compose.yml --env-file deploy/.env exec backup sh -c 'createdb -h postgres -U connect restored && pg_restore -h postgres -U connect -d restored --no-owner --exit-on-error /backups/FILE'`.
   Look inside `restored` first, and run `DELETE FROM email_job WHERE state = 'queued'` in it, or email that was waiting at that time goes out a second time. Only then rename the databases (`ALTER DATABASE connect RENAME TO connect_old`, `ALTER DATABASE restored RENAME TO connect`, connected to `postgres`) and start the services. Keep `connect_old` until you are sure.
   With a hosted database instead: use the provider's point-in-time recovery to a new database, check it, then point `DATABASE_URL` at it and redeploy. Never run `prisma migrate reset` against a shared database.
4. After a restore, accounts erased since the restore point come back. Re-run erasure: the jobs tick erases every account whose grace period has ended, but accounts erased early on request need the audit log (`account_erased`) to find them. Read it in the old database (`connect_old`), the restored one does not have the newest entries; erase those again by hand and note it in the audit log.

## 4. Whiteboards do not sync

1. Services: "Whiteboards (sync server)" says "Not answering".
2. Restart the sync server (`apps/collab`). Boards are saved in the database every few seconds, so at most the last seconds of drawing are lost.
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
| Many new accounts | Possibly automated sign-ups. Check Sign-ups; tighten rate limits or add a challenge before launch. |
| Job failures | Section 5. |
| Email is not going out, or many emails waiting | People may not be able to sign in. Look for `email_failed` in the web logs. `EAUTH`: the app password was revoked, make a new one and set `SMTP_URL`. `5.4.5`: the provider's daily limit, wait and lower `EMAIL_DAILY_LIMIT`. `ECONNECTION`: the mail server is unreachable. Nothing is lost: waiting email goes out by itself. |
| Pages or requests failed | Look for `request_failed` in the web logs: it has the route and the code people see on the error page. If it started with an update, go back to the version before. |
| The last good backup is old, or could not be restored | `docker compose logs backup`. Usually a full disk. Make one now with `docker compose -f deploy/compose.yml --env-file deploy/.env exec backup /bin/sh /backup.sh once`. |
| Service not answering | Sections 2 and 4. Clears by itself when the service answers again. |

Mark each alert as handled in Operations once dealt with.

## 7. Credentials leaked

1. Rotate the leaked secret at its source (provider console), then update the environment variable and redeploy.
2. `BETTER_AUTH_SECRET` signs sessions and seals authenticator secrets: rotating it signs everyone out and requires staff to set up their authenticator again. Do it only for a real compromise.
3. Record what happened and when in a private incident note. Personal data breaches may need reporting to a regulator within 72 hours (GDPR): ask counsel.

## 8. Abuse in a live meeting

1. Admin, Live calls: find the meeting by its host or the last three letters of its code, choose End meeting, give a reason. Everyone leaves every room and the link stays shut for 24 hours; the reason is in the audit log.
   If strangers are the problem in many meetings, Admin, Pause features stops guests, or new accounts, for everyone.
2. Then handle the report in Admin, Reports, and pause the account if needed.

## 9. Data requests by email

Most people use Settings, Privacy to download or delete. For requests by email: confirm the sender controls the account (reply from the account's address), then ask them to use Settings or act from Admin (mark for deletion). Answer within 30 days and note the request in the reason field.
