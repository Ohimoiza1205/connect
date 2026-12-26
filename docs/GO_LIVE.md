# Going live: the owner's step list (Phase 19)

Status: **not started.** Nothing is deployed and no accounts exist. Each step marked **Owner** needs you: accounts, cards, passwords and the final go-ahead are yours. Steps marked **Claude** can be done in a session once you say go. Background and costs: `docs/HOSTING_PLAN.md`.

Time needed: about 2 hours spread over a day (the Oracle account check can take a while).

## Before you start

- [ ] **Owner:** decide to go ahead with the plan in `docs/HOSTING_PLAN.md` (one free Oracle server, LiveKit Cloud free, Gmail email) and tell Claude "go live".
- [ ] **Owner:** a lawyer reviews the policy drafts (terms, privacy, children's privacy, acceptable use, cookies, recording notice). Until then, only invite family members you know. This is the Phase 19 exit criterion in `docs/ROADMAP.md`.

## 1. Oracle Cloud account (Owner, about 20 minutes)

1. Sign up at oracle.com/cloud/free. Use your own details; a card is asked for identity checks only.
2. Pick the **home region** closest to the first users (for the US Midwest, "US Midwest (Chicago)"). It cannot be changed later.
3. In Billing, set a **budget alert of $1** so any accidental charge is noticed. It only sends an email, it does not stop anything.
4. Optional but recommended: upgrade to **Pay As You Go**. Always Free resources stay free, and Oracle no longer reclaims the server when it is quiet.

## 2. Create the server (Owner, Claude can guide live)

1. Compute, Instances, Create instance.
2. Image: **Ubuntu 24.04**. Shape: **Ampere (VM.Standard.A1.Flex)** with the full Always Free allowance (2 OCPU, 12 GB memory).
   If it says "Out of host capacity", nothing is wrong with your account: many people want these. Choose another availability domain or try again later; Pay As You Go (step 1.4) usually helps. Do not pick another shape, it may cost money.
3. Boot volume: 100 GB.
4. Add your SSH public key, or let Oracle make one: download the private key and keep it safe, it is the only way in.
5. Networking: in the subnet's security list, allow inbound **TCP 80 and 443** from anywhere. Keep SSH (22) limited to your own IP if you can. If SSH stops answering one day, your home address has probably changed: put the new one in this rule.
6. Note the server's **public IP**, for example `203.0.113.7`. Under Networking, IP management, turn it into a **reserved** public IP before step 6. The address of Connect contains it, and a reserved one can move to a new server.

## 3. Prepare the server (Owner runs, or Claude through Remote Control on your PC)

```sh
ssh -i C:\Users\YOU\Downloads\ssh-key.key ubuntu@203.0.113.7   # without -i when you added a key of your own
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
3. Optional: Settings, Webhooks: add `https://<your app address>/api/livekit/webhook`, signed with the same key. Connect then checks each person the moment they connect, instead of within a minute, and the history of calls knows to the second when someone left.

## 5. Email (Owner, about 5 minutes)

1. Sign in to joinconnect.team@gmail.com yourself and turn on **2-step verification**.
2. Google Account, Security, **App passwords**: create one named "Connect server".
3. Keep the 16-letter password for step 6. Never paste it in chat; it only goes in the server's `deploy/.env`.

## 6. Production settings (Owner on the server)

```sh
cd connect
cp deploy/production.env.example deploy/.env
chmod 600 deploy/.env
sed -i "s/^BACKUP_UID=.*/BACKUP_UID=$(id -u)/" deploy/.env   # so that you may copy the backups
nano deploy/.env
```

Fill in, using the server IP with dashes:

- `APP_DOMAIN=203-0-113-7.sslip.io` and `COLLAB_DOMAIN=collab.203-0-113-7.sslip.io`: only the names, without https://
- the database password, made with `openssl rand -hex 32` (letters and digits only: it goes into an address)
- four secrets, each made with `openssl rand -base64 32` (different each time)
- `SMTP_URL=smtps://joinconnect.team%40gmail.com:APPPASSWORD@smtp.gmail.com:465` (app password without spaces)
- the three LiveKit values from step 4
- leave the two PUSH keys empty for now: step 7 makes them

Step 7 checks them before anything starts, and says which one is wrong.

## 7. Start Connect (Owner says go, then run)

```sh
sh deploy/update.sh
docker compose -f deploy/compose.yml --env-file deploy/.env ps -a
```

All services should be "running" (migrate shows "exited (0)", which is correct). The first certificates can take a few minutes. The script waits for them and ends with "both addresses open with a certificate".

**Then look from outside:** on your phone, with Wi-Fi off, open `https://203-0-113-7.sslip.io` and `https://collab.203-0-113-7.sslip.io/health`. If one does not open:

```sh
docker compose -f deploy/compose.yml --env-file deploy/.env logs --tail 50 caddy
```

- "timeout" or "connection refused": port 80 or 443 is closed (step 2.5 and the iptables lines of step 3).
- "rateLimited": wait until the time it names. Do not keep restarting, a name may fail only 5 times an hour.

Optional, for call alerts when Connect is closed: make two keys once and keep them, because new keys switch the alerts off for everyone.

```sh
docker compose -f deploy/compose.yml --env-file deploy/.env run --rm --no-deps web npm run push:keys -w @connect/web
nano deploy/.env   # put the two lines in place of the empty ones
sh deploy/update.sh settings
```

Try them on a real iPhone and Android phone before telling people about them (D-059).

**Restart the server once now**, with `sudo reboot`, and look a few minutes later: everything must come back by itself.

## 8. Your Admin account

```sh
docker compose -f deploy/compose.yml --env-file deploy/.env exec web npm run admin:invite-owner -w @connect/web -- you@example.com
```

It prints a one-time link (valid 72 hours). Open it, type your name, and scan the code with an authenticator app. No email is sent for this. Then open Admin, Operations: every service except the ones you skipped should be green.

**Close the door:** in Admin, Who can join, press "Let in only invited people" and invite one address: a second one of your own. From now on nobody else can make an account. If People already shows someone you do not know, they came before you closed the door.

**That also tests email**, which the green light cannot do before anything was ever sent: the invitation must arrive, and when you follow it in a private window, a code within a minute each; look in spam too. If it does not, the reason is in Admin, Operations, and usually it is the app password (step 5).

## 9. Backups off the server (Owner, once; then automatic)

The `backup` service writes a compressed database copy every day to `deploy/backups` and keeps 14. Once a week it restores the newest copy into an empty database to prove that it works. Admin, Operations shows both, and you get an alert when backups stop. A copy on the same disk does not survive losing the server, so also copy them somewhere else:

- Simplest: from your PC each week, `scp -i C:\Users\YOU\Downloads\ssh-key.key ubuntu@203.0.113.7:connect/deploy/backups/*.dump .` (or WinSCP on Windows).
- Automatic: install `rclone` on the server and connect it to your Google Drive once (`rclone config`). Then run `rclone config` again and add a second remote of the type `crypt` on top of `gdrive:connect-backups`, named `connect-safe`: the copies are then encrypted before they leave the server. Add a daily cron line: `rclone copy ~/connect/deploy/backups connect-safe:`. The next day, check that a copy arrived: `rclone ls connect-safe:` must list it. Keep both crypt passwords in your password manager; without them the copies cannot be opened.

A backup holds everything people wrote, so treat a copy on your PC the same way: an encrypted disk, and delete the old ones.

**Also keep a copy of `deploy/.env`**, in your password manager and not next to the backups. It is in no backup, and without its `BETTER_AUTH_SECRET` your Admin authenticator stops working after a restore. Replace the copy whenever you change the file.

Practise it once before you invite people: bring back yesterday's backup with `docs/RUNBOOKS.md`, section 3, steps 1 to 5, then undo it (step 7) and clean up (step 8). Section 10 there is for losing the whole server.

## 10. Watching it (Owner, 10 minutes)

1. Create two free uptime monitors (for example UptimeRobot), alerting your email: `https://<app domain>/api/health/ready` and `https://collab.<app domain>/health`. Connect cannot see from inside when the second address stops working for others.
2. Connect already emails the owner about alerts every 5 minutes (Admin, Operations); check that one arrives by stopping the sync server briefly: `docker compose -f deploy/compose.yml --env-file deploy/.env stop collab`, wait 6 minutes, then `start collab`.

## 11. Invite the beta

**Before anyone aged 12 is invited**, decide D-OPEN-21 with a lawyer. Until then invite people of 13 and over.

Invite people in Admin, Who can join: each gets an email with your name and the link, and the list shows whom the email did not reach. A teacher among them brings in their class by inviting the students by email on the People page of the class; the class code alone is not enough for someone without an account.

Keep it to people you know until the lawyer review is done. Uploads are checked for viruses (Admin, Operations, "Virus scanner"). Ask testers to tell you about anything odd; an in-app feedback button is part of the Phase 19 build.

## Updating later

```sh
cd connect && git pull && sh deploy/update.sh
```

Any time of day works: people stay in their calls, whiteboards carry on, and pages wait a few seconds while the app restarts. The script makes a backup, builds the new version while the old one keeps running, updates the database, starts the new version and opens a page to see that it works. When something fails it goes back to the version before by itself and says why.

If you notice a problem later: `sh deploy/update.sh back`. More in `docs/RUNBOOKS.md`, section 12.

## Once a month

At a quiet time, for the security updates of the server itself, its database and its HTTPS. Whiteboards reconnect after a minute; do not do it during a lesson.

```sh
sudo apt update && sudo apt upgrade -y
cd ~/connect
docker compose -f deploy/compose.yml --env-file deploy/.env pull postgres caddy backup
docker compose -f deploy/compose.yml --env-file deploy/.env up -d --no-build
sudo reboot
```

Afterwards open `https://<app domain>/api/health/ready`.

## Optional later

- **Domain:** buy one (D-OPEN-15), point an A record for the app name and `collab.` at the server IP, change `APP_DOMAIN` and `COLLAB_DOMAIN`, then `sh deploy/update.sh settings`. A plain restart does not read the file again; the same goes for the next two.
- **Google sign-in** (free, about 10 minutes, no card). It needs an address that stays the same: with a link that changes at every start (Cloudflare quick tunnel) the button stays hidden.
  1. Open [console.cloud.google.com](https://console.cloud.google.com) with the Google account that Connect should belong to, and create a project named "Connect".
  2. In the menu open **Google Auth Platform** and press **Get started**. App name: Connect. Support email: yours. Audience: **External**. Do not add a logo: that starts a check by Google.
  3. Under **Audience**, press **Publish app**. Otherwise only test users that you list can sign in. Connect asks only for name and email address, so there is nothing to have checked.
  4. Under **Clients**, press **Create client**, type **Web application**. Under **Authorized redirect URIs** add exactly `https://<app domain>/api/auth/callback/google`.
  5. Copy the client ID and the client secret into `deploy/.env` as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. The secret goes nowhere else, also not into a chat.
  6. Run `sh deploy/update.sh settings`. The button "Continue with Google" is now on the sign-in page. When the address changes later, change the redirect in step 4 too.
- **Better email:** with a domain, switch `SMTP_URL` to Resend.
