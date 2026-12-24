#!/bin/sh
# Puts a new version of Connect online, and goes back by itself when it does not work (D-060).
# People stay in their calls. Pages wait a few seconds while the app restarts.
#
#   git pull && sh deploy/update.sh    puts out the version in this folder
#   sh deploy/update.sh back           goes back to the version before
#   sh deploy/update.sh settings       uses a changed deploy/.env, with the version in use
#
# It keeps the last versions as connect:<commit>. connect:latest is the one in use, and changes only
# at the moment of the switch. What it did is in deploy/update.log.
set -eu
cd "$(dirname "$0")/.."
KEEP=4
NEED_GB=${UPDATE_NEED_GB:-5}
PREVIOUS=deploy/.previous-version
# Exists only while an update is switching, and holds the version to go back to.
SWITCHING=deploy/.switching-from
LOG=deploy/update.log

# The work runs by itself: closing this window or losing the connection only stops the watching.
if [ -z "${UPDATE_ALONE:-}" ]; then
  if ! flock -n deploy/.update-lock true; then
    echo "update: another update is still running. Follow it with: tail -f $LOG"
    exit 1
  fi
  : >"$LOG"
  UPDATE_ALONE=1 setsid sh deploy/update.sh "$@" >>"$LOG" 2>&1 </dev/null &
  work=$!
  trap 'echo; echo "update: it carries on without this window. Follow it with: tail -f $LOG"; exit 130' INT
  tail -n +1 -f --pid="$work" "$LOG"
  wait "$work"
  exit $?
fi

dc() { docker compose -f deploy/compose.yml --env-file deploy/.env "$@"; }
say() { echo "update: $*"; }
stop() {
  echo "update: $*" >&2
  exit 1
}
has() { docker image inspect "$1" >/dev/null 2>&1; }
version_of() { docker image inspect -f '{{range .Config.Env}}{{println .}}{{end}}' "$1" | sed -n 's/^APP_VERSION=//p'; }

exec 9>deploy/.update-lock
flock -n 9 || stop "another update is still running."
[ -f deploy/.env ] || stop "deploy/.env is missing. See docs/GO_LIVE.md, step 6."

# The app answers, it is the version we mean, and a page with the database behind it opens.
works() {
  tries=0
  while [ "$tries" -lt 45 ]; do
    if dc exec -T web node -e '
      const get = (p) => fetch("http://localhost:3000" + p, { signal: AbortSignal.timeout(5000) });
      const ready = await get("/api/health/ready");
      const page = await get("/sign-in");
      // Not ready.ok: the jobs, which it counts too, only start again after the app.
      const { version, services } = await ready.json();
      const good = version === process.argv[1] && services.database === "ok";
      process.exit(good && page.ok ? 0 : 1);
    ' --input-type=module "$1" >/dev/null 2>&1; then return 0; fi
    tries=$((tries + 1))
    sleep 2
  done
  return 1
}

# "Online" above means that the app runs. Whether others can reach it shows in the certificates:
# those are only given out when ports 80 and 443 are open from outside.
reachable() {
  command -v curl >/dev/null || {
    say "curl is not installed here, so open both addresses yourself to see that they work."
    return 0
  }
  for name in APP_DOMAIN COLLAB_DOMAIN; do
    host=$(sed -n "s/^$name=//p" deploy/.env | sed "s/[[:space:]]#.*//" | tail -n 1 | tr -d "\"' \r")
    path=/api/health
    [ "$name" = APP_DOMAIN ] || path=/health
    tries=0
    until curl -fsS -m 5 -o /dev/null --resolve "$host:443:127.0.0.1" "https://$host$path" 2>/dev/null; do
      tries=$((tries + 1))
      if [ "$tries" -ge "${REACH_TRIES:-24}" ]; then
        say "WARNING: https://$host has no working certificate yet, so nobody can open it."
        say "Look at: docker compose -f deploy/compose.yml --env-file deploy/.env logs --tail 50 caddy"
        say "Usually port 80 or 443 is closed (docs/GO_LIVE.md, step 2) or the name is wrong (step 6)."
        return 0
      fi
      [ "$tries" -ne 1 ] || say "waiting for the certificate of $host"
      sleep 5
    done
  done
  say "both addresses open with a certificate."
}

# Puts version $1 online. --no-deps: the database, whiteboards and HTTPS stay up.
switch() {
  docker tag "connect:$1" connect:latest
  dc up -d --no-build --no-deps web && works "$1"
}

go_back() {
  has "connect:$1" || stop "version $1 is not kept any more. See docs/RUNBOOKS.md, section 12."
  switch "$1" || stop "version $1 does not start either. See docs/RUNBOOKS.md, section 12."
  dc up -d --no-build --no-deps collab worker
  rm -f "$SWITCHING"
  say "version $1 is online again."
}

old=""
if has connect:latest; then
  old=$(version_of connect:latest)
  has "connect:$old" || docker tag connect:latest "connect:$old"
fi

case "${1:-}" in
  back)
    before=$(cat "$SWITCHING" 2>/dev/null || cat "$PREVIOUS" 2>/dev/null) ||
      stop "there is no version to go back to."
    go_back "$before"
    [ "$before" = "$old" ] || echo "$old" >"$PREVIOUS"
    exit 0
    ;;
  settings)
    [ -n "$old" ] || stop "Connect is not installed yet: sh deploy/update.sh"
    dc run --rm --no-deps web npm run preflight -w @connect/web || stop "nothing was changed."
    dc up -d --no-build --no-deps web collab worker caddy backup clamav
    works "$old" || stop "Connect does not answer. See docs/RUNBOOKS.md, section 1."
    say "the settings are in use."
    reachable
    exit 0
    ;;
  "") ;;
  *) stop "use it with nothing, back, or settings." ;;
esac

if [ -f "$SWITCHING" ]; then
  say "the last update was cut off, going back to where it started first"
  go_back "$(cat "$SWITCHING")"
  old=$(version_of connect:latest)
fi

[ -z "$(git status --porcelain --untracked-files=no)" ] ||
  stop "files in this folder were changed by hand. Look at them with: git status"
new=$(git rev-parse --short=12 HEAD)
if [ "$new" = "$old" ] && works "$new"; then
  say "version $new is already online. For a changed deploy/.env: sh deploy/update.sh settings"
  exit 0
fi
free=$(df -Pk . | awk 'NR==2 {print int($4 / 1048576)}')
[ "$free" -ge "$NEED_GB" ] ||
  stop "only $free GB of disk is free, $NEED_GB is needed. See docs/RUNBOOKS.md, section 12."

if [ -n "$old" ]; then
  # Does nothing when they are running.
  dc up -d --no-build --no-deps --wait postgres
  dc up -d --no-build --no-deps backup
  # Trying again and again must not push the older backups out.
  if dc exec -T backup sh -c 'test -n "$(find /backups -name "connect-*.dump" -mmin -30)"'; then
    say "there is a backup from the last half hour"
  else
    say "making a backup first"
    dc exec -T backup sh /backup.sh now || stop "the backup failed, so nothing was changed."
  fi
fi

say "building version $new. The version in use keeps running."
CONNECT_TAG=$new CONNECT_COMMIT=$new dc build --pull web || stop "it could not be built. Nothing was changed."
CONNECT_TAG=$new dc run --rm --no-deps web npm run preflight -w @connect/web ||
  stop "deploy/.env needs a change for this version. Nothing was changed."

if [ -z "$old" ]; then
  docker tag "connect:$new" connect:latest
  dc up -d --no-build || true
  works "$new" || stop "Connect did not start. Look at: docker compose -f deploy/compose.yml --env-file deploy/.env logs web migrate"
  say "version $new is online."
  reachable
  exit 0
fi

say "changing the database"
if ! CONNECT_TAG=$new dc run --rm --no-deps migrate; then
  # Each change is one transaction, so nothing of it is left. Without this note Prisma would refuse
  # every later change too.
  failed=$(dc exec -T postgres psql -U connect -d connect -qAt -c \
    'SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NULL AND rolled_back_at IS NULL' || true)
  for name in $failed; do
    CONNECT_TAG=$new dc run --rm --no-deps migrate npx --workspace @connect/web prisma migrate resolve --rolled-back "$name" || true
  done
  stop "the database could not be changed. Version $old is still online."
fi

# True too when the old version is not in this folder's history: then better safe.
changed() { ! git diff --quiet "$old" "$new" -- "$@" 2>/dev/null; }

# The virus scanner first: without it the new version takes no files. A new image brings its fixes.
dc pull -q clamav >/dev/null 2>&1 || true
dc up -d --no-build --no-deps clamav ||
  say "WARNING: the virus scanner does not start, so nobody can add files. See docs/RUNBOOKS.md, section 13."
if changed deploy/clamav; then
  dc up -d --no-build --no-deps --force-recreate clamav || true
fi

say "starting version $new"
echo "$old" >"$SWITCHING"
if ! switch "$new"; then
  dc logs --tail 40 web || true
  say "version $new does not work, going back"
  go_back "$old"
  exit 1
fi
[ "$new" = "$old" ] || echo "$old" >"$PREVIOUS"
rm -f "$SWITCHING"

# Restarting the whiteboards makes everyone reconnect, so only when there is a reason.
if changed apps/collab packages/whiteboard-sync package-lock.json deploy/compose.yml; then
  dc up -d --no-build --no-deps collab
fi
# Starts it when it is not running, and leaves it alone when it is.
dc up -d --no-build --no-deps --no-recreate collab
dc up -d --no-build --no-deps worker
if changed deploy/backup.sh deploy/restore.sh; then
  dc up -d --no-build --no-deps --force-recreate backup
fi
# Newer HTTPS software, with its security fixes. Without an answer the one here stays.
dc pull -q caddy >/dev/null 2>&1 || true
dc up -d --no-build --no-deps caddy
# Does nothing when the settings are the same.
dc exec -T caddy caddy reload --config /etc/caddy/Caddyfile >/dev/null 2>&1 ||
  say "HTTPS kept its old settings: deploy/caddy/Caddyfile has a mistake in it."

# Older versions. The one in use and the one before it always stay.
docker image ls connect --format '{{.Tag}}' | grep -vxF -e latest -e "$new" -e "$old" |
  tail -n "+$((KEEP - 1))" |
  while read -r tag; do docker image rm "connect:$tag" >/dev/null 2>&1 || true; done
docker image prune -f >/dev/null
docker builder prune -f --filter until=336h >/dev/null 2>&1 || true
reachable
say "version $new is online. If something is wrong: sh deploy/update.sh back"
