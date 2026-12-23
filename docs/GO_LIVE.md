# Going live: the owner's step list (Phase 19)

Status: **not started.** Nothing is deployed and no accounts exist. Each step marked **Owner** needs you: accounts, cards, passwords and the final go-ahead are yours. Steps marked **Claude** can be done in a session once you say go. Background and costs: `docs/HOSTING_PLAN.md`.

Time needed: about 2 hours spread over a day (the Oracle account check can take a while).

## Before you start

- [ ] **Owner:** decide to go ahead with the plan in `docs/HOSTING_PLAN.md` (one free Oracle server, LiveKit Cloud free, Gmail email) and tell Claude "go live".
- [ ] **Owner:** a lawyer reviews the policy drafts (terms, privacy, children's privacy, acceptable use, cookies, recording notice). Until then, only invite family members you know. This is the Phase 19 exit criterion in `docs/ROADMAP.md`.

## 1. Oracle Cloud account (Owner, about 20 minutes)

1. Sign up at oracle.com/cloud/free. Use your own details; a card is asked for identity checks only.
2. Pick the **home region** closest to the first users (for the US Midwest, "US Midwest (Chicago)"). It cannot be changed later.
3. In Billing, set a **budget alert of $1** so any accidental charge is noticed.
4. Optional but recommended: upgrade to **Pay As You Go**. Always Free resources stay free, and Oracle no longer reclaims the server when it is quiet.

## 2. Create the server (Owner, Claude can guide live)

1. Compute, Instances, Create instance.
2. Image: **Ubuntu 24.04**. Shape: **Ampere (VM.Standard.A1.Flex)** with the full Always Free allowance (2 OCPU, 12 GB memory).
3. Boot volume: 100 GB.
4. Add your SSH public key (or let Oracle make one and keep the private key safe).
5. Networking: in the subnet's security list, allow inbound **TCP 80 and 443** from anywhere. Keep SSH (22) limited to your own IP if you can.
6. Note the server's **public IP**, for example `203.0.113.7`.

## 3. Prepare the server (Owner runs, or Claude through Remote Control on your PC)

```sh
ssh ubuntu@203.0.113.7
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
sudo netfilter-persistent save
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker ubuntu && exit   # log in again afterwards
```

Get the code onto the server with a read-only deploy key for the private repo:

```sh
ssh-keygen -t ed25519 -f ~/.ssh/connect_deploy -N ""
cat ~/.ssh/connect_deploy.pub   # add on GitHub: repo Settings, Deploy keys, read-only
GIT_SSH_COMMAND="ssh -i ~/.ssh/connect_deploy" git clone git@github.com:Ohimoiza1205/connect.git
git -C connect config core.sshCommand "ssh -i ~/.ssh/connect_deploy"   # so later updates use the same key
```

## 4. LiveKit Cloud for video (Owner, about 10 minutes)

1. Sign up at cloud.livekit.io and create a project on the free **Build** plan.
2. Settings, Keys: create a key. Keep the **URL** (`wss://...livekit.cloud`), **API key** and **API secret** for step 6.
3. Optional: Settings, Webhooks: add `https://<your app address>/api/livekit/webhook`, signed with the same key. Connect then checks each person the moment they connect, instead of within a minute.

## 5. Email (Owner, about 5 minutes)

1. Sign in to joinconnect.team@gmail.com yourself and turn on **2-step verification**.
2. Google Account, Security, **App passwords**: create one named "Connect server".
3. Keep the 16-letter password for step 6. Never paste it in chat; it only goes in the server's `deploy/.env`.

## 6. Production settings (Owner on the server)

```sh
cd connect
cp deploy/production.env.example deploy/.env
chmod 600 deploy/.env
nano deploy/.env
```

Fill in, using the server IP with dashes:

- `APP_DOMAIN=203-0-113-7.sslip.io` and `COLLAB_DOMAIN=collab.203-0-113-7.sslip.io`
- the database password, made with `openssl rand -hex 32` (letters and digits only: it goes into an address)
- four secrets, each made with `openssl rand -base64 32` (different each time)
- `SMTP_URL=smtps://joinconnect.team%40gmail.com:APPPASSWORD@smtp.gmail.com:465` (app password without spaces)
- the three LiveKit values from step 4
- optional, for call alerts when Connect is closed: the two lines that `npm run push:keys -w @connect/web` prints. Run it once and keep the keys: new keys switch the alerts off for everyone. Try them on a real iPhone and Android phone before telling people about them (D-059)

Step 7 checks them before anything starts, and says which one is wrong.

## 7. Start Connect (Owner says go, then run)

```sh
sh deploy/update.sh
docker compose -f deploy/compose.yml ps
```

All services should be "running" (migrate shows "exited (0)", which is correct). Open `https://203-0-113-7.sslip.io` and `https://203-0-113-7.sslip.io/api/health/ready`.

## 8. Your Admin account

```sh
docker compose -f deploy/compose.yml --env-file deploy/.env exec web npm run admin:invite-owner -w @connect/web -- you@example.com
```

It prints a one-time link (valid 72 hours). Open it, sign in with the emailed code and set up the authenticator app. Then open Admin, Operations: every service except the ones you skipped should be green.

## 9. Backups off the server (Owner, once; then automatic)

The `backup` service writes a compressed database copy every day to `deploy/backups` and keeps 14. Once a week it restores the newest copy into an empty database to prove that it works. Admin, Operations shows both, and you get an alert when backups stop. A copy on the same disk does not survive losing the server, so also copy them somewhere else:

- Simplest: from your PC each week, `scp ubuntu@203.0.113.7:connect/deploy/backups/*.dump .` (or WinSCP on Windows).
- Automatic: install `rclone` on the server and connect it to your Google Drive once (`rclone config`). Then run `rclone config` again and add a second remote of the type `crypt` on top of `gdrive:connect-backups`, named `connect-safe`: the copies are then encrypted before they leave the server. Add a daily cron line: `rclone copy ~/connect/deploy/backups connect-safe:`. Keep both crypt passwords in your password manager; without them the copies cannot be opened.

A backup holds everything people wrote, so treat a copy on your PC the same way: an encrypted disk, and delete the old ones.

**Also keep a copy of `deploy/.env`**, in your password manager and not next to the backups. It is in no backup, and without its `BETTER_AUTH_SECRET` your Admin authenticator stops working after a restore. Replace the copy whenever you change the file.

Practise it once before you invite people: bring back yesterday's backup with `docs/RUNBOOKS.md`, section 3, steps 1 to 5, then undo it (step 7) and clean up (step 8). Section 10 there is for losing the whole server.

## 10. Watching it (Owner, 10 minutes)

1. Create a free uptime monitor (for example UptimeRobot) for `https://<app domain>/api/health/ready`, alerting your email.
2. Connect already emails the owner about alerts every 5 minutes (Admin, Operations); check that one arrives by stopping the sync server briefly: `docker compose -f deploy/compose.yml stop collab`, wait 6 minutes, then `start collab`.

## 11. Invite the beta

**Before anyone aged 12 is invited**, decide D-OPEN-21 with a lawyer. Until then invite people of 13 and over.

Invite people by sharing the address. Keep it to people you know until the lawyer review is done and malware scanning of uploads exists. Ask testers to tell you about anything odd; an in-app feedback button is part of the Phase 19 build.

## Updating later

```sh
cd connect && git pull && sh deploy/update.sh
```

Any time of day works: people stay in their calls, whiteboards carry on, and pages wait a few seconds while the app restarts. The script makes a backup, builds the new version while the old one keeps running, updates the database, starts the new version and opens a page to see that it works. When something fails it goes back to the version before by itself and says why.

If you notice a problem later: `sh deploy/update.sh back`. More in `docs/RUNBOOKS.md`, section 12.

## Optional later

- **Domain:** buy one (D-OPEN-15), point an A record for the app name and `collab.` at the server IP, change `APP_DOMAIN` and `COLLAB_DOMAIN`, restart.
- **Google sign-in:** create an OAuth client in Google Cloud with redirect `https://<app domain>/api/auth/callback/google`, add `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
- **Better email:** with a domain, switch `SMTP_URL` to Resend.
