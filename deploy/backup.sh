#!/bin/sh
# Database backups (D-048). A copy every day, the newest 14 kept in /backups, and once a week the
# newest copy is restored into an empty database to prove that it works. Each result is written to
# job_run, so Connect Admin shows it and raises an alert when backups stop.
#
#   backup.sh            run for ever
#   backup.sh once       one backup and one test restore, then exit (0 when both worked)
#   backup.sh now        one backup, then exit (deploy/update.sh does this first)
set -u
# The copies hold everything: only this user may read them.
umask 077
KEEP=14
# Fewer when the disk fills up, but never fewer than this.
KEEP_AT_LEAST=3
ROOM_PERCENT=25
RETRY_SECONDS=1800
DB="${PGDATABASE:-connect}"
export PGHOST="${PGHOST:-postgres}" PGUSER="${PGUSER:-connect}"

# job_run row: name, ok, started (epoch), summary JSON or error text. Never stops the script.
record() {
  now=$(date +%s)
  psql -d "$DB" -qAt -v ON_ERROR_STOP=1 -v name="$1" -v ok="$2" -v started="$3" \
    -v ms="$(((now - $3) * 1000))" -v summary="$4" -v error="$5" >/dev/null 2>&1 <<'SQL' || true
INSERT INTO job_run (id, name, "startedAt", "durationMs", ok, summary, error)
VALUES (gen_random_uuid()::text, :'name', to_timestamp(:started) AT TIME ZONE 'UTC', :ms, :'ok',
        NULLIF(:'summary', '')::jsonb, NULLIF(:'error', ''));
SQL
}

# How much of the disk is free, in percent and in kilobytes. The database is on the same disk.
free_percent() { df -P /backups | awk 'NR == 2 { print int($4 * 100 / ($3 + $4)) }'; }
free_kb() { df -P /backups | awk 'NR == 2 { print $4 }'; }

# Admin warns when this gets low. A full disk stops everything, the warnings too.
watch_disk() {
  free=$(free_percent)
  record disk true "$(date +%s)" "{\"freePercent\": ${free:-0}}" ""
}

# Old copies go first: a full disk would stop the database itself.
make_room() {
  while [ "$(ls -1 /backups/connect-*.dump 2>/dev/null | wc -l)" -gt "$KEEP_AT_LEAST" ] &&
    [ "$(free_percent)" -lt "$ROOM_PERCENT" ]; do
    oldest=$(ls -1t /backups/connect-*.dump | tail -n 1)
    echo "backup: the disk is filling up, removing $oldest"
    rm -f "$oldest" || return 0
  done
}

# One at a time: deploy/update.sh asks for a copy too, perhaps while the daily one is being made.
backup() {
  (
    flock 9
    make_copy
  ) 9>/backups/.lock
}

make_copy() {
  started=$(date +%s)
  # Left behind when the container was stopped in the middle of a copy.
  rm -f /backups/connect-*.part
  make_room
  # A copy may need as much as the last one and some more, and the database has to go on writing.
  last_kb=$(ls -1t /backups/connect-*.dump 2>/dev/null | head -n 1 | xargs -r du -k | cut -f 1)
  if [ "$(free_kb)" -lt "$((${last_kb:-0} * 5 / 4 + ${SPARE_KB:-1048576}))" ]; then
    echo "backup: not enough free space for another copy" >&2
    record backup false "$started" "" "The disk is too full for another copy."
    return 1
  fi
  file="/backups/connect-$(date -u +%Y-%m-%dT%H%M%S).dump"
  # The custom format is compressed and checks itself. No pipe: a pipe would hide a failed dump.
  if ! pg_dump -d "$DB" --no-owner --format=custom --file="$file.part"; then
    rm -f "$file.part"
    echo "backup: failed, the newest good copy is kept" >&2
    record backup false "$started" "" "The database could not be copied."
    return 1
  fi
  if ! pg_restore --list "$file.part" >/dev/null; then
    rm -f "$file.part"
    echo "backup: the copy could not be read back" >&2
    record backup false "$started" "" "The copy could not be read back."
    return 1
  fi
  # Readable for the person who copies it off the server, and nobody else.
  chown "${BACKUP_UID:-1000}" "$file.part"
  sync
  mv "$file.part" "$file"
  bytes=$(wc -c < "$file" | tr -d ' ')
  # Only after a good copy: failures never push out the last working ones.
  ls -1t /backups/connect-*.dump 2>/dev/null | tail -n "+$((KEEP + 1))" | xargs -r rm -f
  echo "backup: wrote $file ($bytes bytes)"
  record backup true "$started" "{\"bytes\": $bytes}" ""
  # Results older than three months. Admin keeps the last ones as long as it takes.
  psql -d "$DB" -qAt -c "DELETE FROM job_run WHERE name IN ('backup', 'restore_check') AND \"startedAt\" < now() AT TIME ZONE 'UTC' - interval '90 days'" >/dev/null 2>&1 || true
}

# Restores the newest copy into a scratch database and looks inside.
restore_check() {
  started=$(date +%s)
  scratch="connect_restore_check"
  # It is a second database for a while, on the same disk.
  need=$(psql -d "$DB" -qAt -c "SELECT pg_database_size(current_database()) / 1024 * 5 / 4")
  if [ "$(free_kb)" -lt "$((${need:-0} + ${SPARE_KB:-1048576}))" ]; then
    echo "backup: not enough free space for a test restore" >&2
    record restore_check false "$started" "" "The disk is too full for a test restore."
    return 1
  fi
  newest=$(ls -1t /backups/connect-*.dump 2>/dev/null | head -n 1)
  if [ -z "$newest" ] || ! dropdb --if-exists --force "$scratch" || ! createdb "$scratch"; then
    echo "backup: the test restore could not start" >&2
    record restore_check false "$started" "" "The test restore could not start."
    return 1
  fi
  tables=0
  # --exit-on-error: a restore with errors is not a working backup.
  if pg_restore -d "$scratch" --no-owner --exit-on-error "$newest"; then
    tables=$(psql -d "$scratch" -qAt -c "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public'")
    psql -d "$scratch" -qAt -c 'SELECT count(*) FROM "user"' >/dev/null || tables=0
  fi
  dropdb --if-exists --force "$scratch"
  if [ "${tables:-0}" -gt 10 ]; then
    echo "backup: test restore worked ($tables tables)"
    record restore_check true "$started" "{\"tables\": $tables}" ""
  else
    echo "backup: TEST RESTORE FAILED for $newest" >&2
    record restore_check false "$started" "" "The newest backup could not be restored."
    return 1
  fi
}

if [ "${1:-}" = "now" ]; then
  backup
  exit $?
fi
if [ "${1:-}" = "once" ]; then
  backup && restore_check
  exit $?
fi

# Stop at once when the container is stopped, not after the sleep.
trap 'exit 0' TERM INT
# Half an hour at a time, so the free space is never old news.
rest() {
  left=$1
  while [ "$left" -gt 0 ]; do
    watch_disk
    nap=$((left < 1800 ? left : 1800))
    sleep "$nap" & wait $!
    left=$((left - nap))
  done
}
last_check=0
while true; do
  # A restart does not make another copy: a restart loop would push the older ones out.
  if [ -n "$(find /backups -name 'connect-*.dump' -mmin -1380 2>/dev/null)" ]; then
    rest 1800
    continue
  fi
  if backup; then
    now=$(date +%s)
    if [ $((now - last_check)) -ge 604800 ] && restore_check; then last_check=$now; fi
    rest 86400
  else
    rest "$RETRY_SECONDS"
  fi
done
