#!/bin/sh
# Puts a new version of Connect online, and goes back by itself when it does not work (D-060).
# People stay in their calls. Pages wait a few seconds while the app restarts.
#
#   git pull && sh deploy/update.sh    puts out the version in this folder
#   sh deploy/update.sh back           goes back to the version before
#   sh deploy/update.sh settings       uses a changed deploy/.env, with the version in use
#
# It keeps the last versions as connect:<commit>. connect:latest is the one in use.
set -eu
cd "$(dirname "$0")/.."
KEEP=4
NEED_GB=${UPDATE_NEED_GB:-5}
PREVIOUS=deploy/.previous-version

dc() { docker compose -f deploy/compose.yml --env-file deploy/.env "$@"; }
say() { echo "update: $*"; }
stop() {
  echo "update: $*" >&2
  exit 1
}
version_of() { docker image inspect -f '{{range .Config.Env}}{{println .}}{{end}}' "$1" | sed -n 's/^APP_VERSION=//p'; }

# The app answers, it is the version we mean, and a page with the database behind it opens.
works() {
  tries=0
  while [ "$tries" -lt 45 ]; do
    if dc exec -T web node -e '
      const get = (p) => fetch("http://localhost:3000" + p, { signal: AbortSignal.timeout(5000) });
      const ready = await get("/api/health/ready");
      const page = await get("/sign-in");
      process.exit(ready.ok && page.ok && (await ready.json()).version === process.argv[1] ? 0 : 1);
    ' --input-type=module "$1" >/dev/null 2>&1; then return 0; fi
    tries=$((tries + 1))
    sleep 2
  done
  return 1
}

# Starts what connect:latest is now. --no-deps: the database, whiteboards and HTTPS stay up.
switch() {
  dc up -d --no-build --no-deps web || return 1
  works "$1" || return 1
}

go_back() {
  docker tag "connect:$1" connect:latest
  switch "$1" || stop "version $1 does not start either. See docs/RUNBOOKS.md, section 12."
  dc up -d --no-build --no-deps collab worker
  say "version $1 is online again."
}

[ -f deploy/.env ] || stop "deploy/.env is missing. See docs/GO_LIVE.md, step 6."

if [ "${1:-}" = "back" ]; then
  before=$(cat "$PREVIOUS" 2>/dev/null) || stop "there is no version to go back to."
  now=$(version_of connect:latest)
  docker image inspect "connect:$before" >/dev/null 2>&1 || stop "version $before is not kept any more."
  go_back "$before"
  echo "$now" > "$PREVIOUS"
  exit 0
fi

if [ "${1:-}" = "settings" ]; then
  dc run --rm --no-deps web npm run preflight -w @connect/web || stop "nothing was changed."
  # Not --no-deps: a changed address is also a change for HTTPS. The database keeps running.
  dc up -d --no-build web collab worker caddy
  works "$(version_of connect:latest)" || stop "Connect does not answer. See docs/RUNBOOKS.md, section 1."
  say "the settings are in use."
  exit 0
fi
[ -z "${1:-}" ] || stop "use it with nothing, back, or settings."

[ -z "$(git status --porcelain --untracked-files=no)" ] ||
  stop "files in this folder were changed by hand. Look at them with: git status"
new=$(git rev-parse --short=12 HEAD)
old=""
if [ -n "$(dc ps -q web)" ]; then
  old=$(version_of "$(docker inspect -f '{{.Image}}' "$(dc ps -q web)")")
fi
if [ "$new" = "$old" ]; then
  say "version $new is already online. For a changed deploy/.env: sh deploy/update.sh settings"
  exit 0
fi
free=$(df -Pk . | awk 'NR==2 {print int($4 / 1048576)}')
[ "$free" -ge "$NEED_GB" ] ||
  stop "only $free GB of disk is free, $NEED_GB is needed. See docs/RUNBOOKS.md, section 12."

if [ -n "$old" ]; then
  # So that connect:$old exists, also when that version was started by hand.
  docker tag "$(docker inspect -f '{{.Image}}' "$(dc ps -q web)")" "connect:$old"
  say "making a backup first"
  dc exec -T backup sh /backup.sh now || stop "the backup failed, so nothing was changed."
fi

say "building version $new. The version in use keeps running."
CONNECT_COMMIT=$new dc build web || {
  [ -z "$old" ] || docker tag "connect:$old" connect:latest
  stop "it could not be built. Nothing was changed."
}
docker tag connect:latest "connect:$new"

if [ -z "$old" ]; then
  dc up -d --no-build
  works "$new" || stop "Connect did not start. Look at: docker compose -f deploy/compose.yml --env-file deploy/.env logs web migrate"
  say "version $new is online."
  exit 0
fi

dc run --rm --no-deps web npm run preflight -w @connect/web || {
  docker tag "connect:$old" connect:latest
  stop "deploy/.env needs a change for this version. Nothing was changed."
}

say "changing the database"
if ! dc run --rm --no-deps migrate; then
  # Each change is one transaction, so nothing of it is left. Without this note Prisma would refuse
  # every later change too.
  failed=$(dc exec -T postgres psql -U connect -d connect -qAt -c \
    'SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NULL AND rolled_back_at IS NULL')
  for name in $failed; do
    dc run --rm --no-deps migrate npx --workspace @connect/web prisma migrate resolve --rolled-back "$name" || true
  done
  docker tag "connect:$old" connect:latest
  stop "the database could not be changed. Version $old is still online."
fi

say "starting version $new"
if ! switch "$new"; then
  dc logs --tail 40 web >&2 || true
  say "version $new does not work, going back" >&2
  go_back "$old" >&2
  exit 1
fi
echo "$old" > "$PREVIOUS"

changed() { ! git diff --quiet "$old" "$new" -- "$@" 2>/dev/null; }
# Restarting the whiteboards makes everyone reconnect, so only when there is a reason.
if changed apps/collab packages/whiteboard-sync package-lock.json deploy/compose.yml; then
  dc up -d --no-build --no-deps collab
fi
dc up -d --no-build --no-deps worker
if changed deploy/backup.sh deploy/restore.sh; then
  dc up -d --no-build --no-deps --force-recreate backup
fi
# Does nothing when the settings are the same.
dc exec -T caddy caddy reload --config /etc/caddy/Caddyfile >/dev/null 2>&1 ||
  say "HTTPS kept its old settings: deploy/caddy/Caddyfile has a mistake in it."

# Older versions. One that something still runs on stays.
docker image ls connect --format '{{.Tag}}' | grep -v '^latest$' | tail -n "+$((KEEP + 1))" |
  while read -r tag; do docker image rm "connect:$tag" >/dev/null 2>&1 || true; done
docker image prune -f >/dev/null
docker builder prune -f --filter until=336h >/dev/null 2>&1 || true
say "version $new is online. If something is wrong: sh deploy/update.sh back"
