#!/bin/sh
# Bring the database back from a backup (D-054). Nothing is replaced until "switch", and "undo"
# goes back. Runs inside the backup container; docs/RUNBOOKS.md sections 3 and 10 have the steps.
#
#   restore.sh list             the backups there are, newest first, with their size
#   restore.sh load FILE        puts a backup into a second database and shows what is in it
#   restore.sh switch           uses that database from now on; the one before is kept
#   restore.sh switch --as-is   the same, without carrying over what was decided since the backup
#   restore.sh undo             goes back to the database from before the switch
#   restore.sh clean            removes every database that is not in use
set -eu
DB="${PGDATABASE:-connect}"
NEW="${DB}_restored"
OLD="${DB}_old"
UNDONE="${DB}_undone"
# Only a backup that loaded to the end gets the name that "switch" looks for.
PART="${DB}_loading"
FILES="${BACKUPS:-/backups}"
export PGHOST="${PGHOST:-postgres}" PGUSER="${PGUSER:-connect}"
export PGOPTIONS="-c client_min_messages=warning"

say() { echo "restore: $*"; }
stop() { echo "restore: $*" >&2; exit 1; }
ask() { psql -d "$1" -qAt -v ON_ERROR_STOP=1 -c "$2"; }
exists() { [ "$(ask postgres "SELECT count(*) FROM pg_database WHERE datname = '$1'")" = 1 ]; }
# Connect must not be writing while its database changes name.
quiet() {
  open=$(ask postgres "SELECT count(*) FROM pg_stat_activity WHERE datname = '$DB'")
  [ "$open" = 0 ] || stop "Connect is still using the database. Stop web, worker and collab first."
}

# What is read from the database that goes, one per line: table, columns (or all), condition (or -).
WANTED='user|id email status name onboardedAt birthDate isMinor guardianWithdrawnAt deletionRequestedAt deletionByStaff calendarTokenHash photoOff|-
profile_photo|id userId|-
session|id|-
push_subscription|id|-
guardian_request|all|-
staff_member|all|-
staff_invite|all|-
user_block|all|-
user_report|all|-
brake|all|-
signup_invite|all|-
meeting|id status lobby allowGuests passcodeHash locked closedUntil|-
meeting_attendee|all|-
meeting_invite|id|-
meeting_visit|all|-
lesson_replay|id sharedAt|-
replay_voice|id|-
classroom|id code joinApproval|-
class_member|all|-
class_removal|all|-
class_invite|id|-
board|id linkAccess|-
board_member|all|-
direct_message|id body fileId deletedAt|"deletedAt" IS NOT NULL
notification_setting|all|-
policy_acceptance|all|-
reminder_sent|all|-
email_job|all|-
audit_event|all|-'

columns() {
  ask "$1" "SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = '$2' ORDER BY ordinal_position"
}

# carry FROM TO [undo]: what people and staff decided in FROM also counts in TO. A table that cannot
# be read is left out and named. TO is changed in one transaction, and doing it twice does no harm.
# With undo, FROM came from a backup that is older than TO: what it does not have was not removed.
carry() {
  from="$1" to="$2"
  dir=$(mktemp -d)
  # shellcheck disable=SC2064
  trap "rm -rf '$dir'" EXIT
  sql="$dir/carry.sql"
  echo 'DROP SCHEMA IF EXISTS was CASCADE; CREATE SCHEMA was;' > "$sql"
  [ "${3:-}" != undo ] || echo 'CREATE TABLE was.undoing ();' >> "$sql"
  unread=""
  people=0
  if [ -n "$from" ] && exists "$from"; then
    people=$(ask "$from" 'SELECT count(*) FROM "user"' 2>/dev/null) || people=unread
  fi
  if [ "$people" != 0 ]; then
    echo "$WANTED" > "$dir/wanted"
    while IFS='|' read -r table wanted condition; do
      columns "$to" "$table" > "$dir/there"
      # A table that is newer than the backup: the update after the restore creates it, empty.
      [ -s "$dir/there" ] || continue
      if ! columns "$from" "$table" > "$dir/here" 2>/dev/null || [ ! -s "$dir/here" ]; then
        unread="$unread $table"
        continue
      fi
      # The backup can be from an older version: only the columns that both have.
      list=$(grep -Fx -f "$dir/there" "$dir/here" | while read -r column; do
        case " $wanted " in *" all "* | *" $column "*) printf ',"%s"' "$column" ;; esac
      done)
      list="${list#,}"
      [ "$condition" = - ] && condition=true
      if psql -d "$from" -qAt -v ON_ERROR_STOP=1 \
        -c "COPY (SELECT $list FROM public.\"$table\" WHERE $condition) TO STDOUT" > "$dir/$table.rows" 2>/dev/null; then
        echo "CREATE TABLE was.\"$table\" AS SELECT $list FROM public.\"$table\" WITH NO DATA;" >> "$sql"
        printf '%s\n' "\\copy was.\"$table\" FROM '$dir/$table.rows'" >> "$sql"
      else
        unread="$unread $table"
      fi
    done < "$dir/wanted"
  fi

  cat >> "$sql" <<'SQL'
-- The columns that make a row of a table the same row, as a condition between p and w.
CREATE FUNCTION was.same(t text) RETURNS text LANGUAGE sql AS $$
  SELECT string_agg(format('p.%1$I = w.%1$I', a.attname), ' AND ')
  FROM pg_index i JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY (i.indkey)
  WHERE i.indisprimary AND i.indrelid = format('public.%I', t)::regclass
$$;
CREATE FUNCTION was.has(t text) RETURNS boolean LANGUAGE sql AS $$
  SELECT to_regclass(format('was.%I', t)) IS NOT NULL
$$;
-- Rows that both have take the newer values.
CREATE FUNCTION was.follow(t text) RETURNS void LANGUAGE plpgsql AS $$
DECLARE changes text;
BEGIN
  IF NOT was.has(t) THEN RETURN; END IF;
  SELECT string_agg(format('%1$I = w.%1$I', column_name), ', ') INTO changes
  FROM information_schema.columns
  WHERE table_schema = 'was' AND table_name = t AND strpos(was.same(t), format('p.%I =', column_name)) = 0;
  IF changes IS NULL THEN RETURN; END IF;
  EXECUTE format('UPDATE public.%I p SET %s FROM was.%I w WHERE %s', t, changes, t, was.same(t));
END $$;
-- Rows from after the backup. One that belongs to something that is not in the backup is left out.
CREATE FUNCTION was.add(t text) RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  list text;
  one tid;
  insertion text;
BEGIN
  IF NOT was.has(t) THEN RETURN; END IF;
  SELECT string_agg(quote_ident(column_name), ', ' ORDER BY ordinal_position) INTO list
  FROM information_schema.columns WHERE table_schema = 'was' AND table_name = t;
  insertion := format('INSERT INTO public.%I (%s) SELECT %s FROM was.%I w WHERE NOT EXISTS (SELECT 1 FROM public.%I p WHERE %s)',
    t, list, list, t, t, was.same(t));
  BEGIN
    EXECUTE insertion || ' ON CONFLICT DO NOTHING';
  EXCEPTION WHEN integrity_constraint_violation THEN
    FOR one IN EXECUTE format('SELECT ctid FROM was.%I', t) LOOP
      BEGIN
        EXECUTE insertion || ' AND w.ctid = $1 ON CONFLICT DO NOTHING' USING one;
      EXCEPTION WHEN integrity_constraint_violation THEN NULL;
      END;
    END LOOP;
  END;
END $$;
-- Rows that were removed since the backup, when what they belong to is still there: a class or a
-- person that is itself gone may be the reason for the restore. links: column, table, and so on.
CREATE FUNCTION was.remove(t text, VARIADIC links text[] DEFAULT '{}') RETURNS void LANGUAGE plpgsql AS $$
DECLARE removal text;
BEGIN
  IF NOT was.has(t) OR (t <> 'session' AND was.has('undoing')) THEN RETURN; END IF;
  removal := format('DELETE FROM public.%I p WHERE NOT EXISTS (SELECT 1 FROM was.%I w WHERE %s)', t, t, was.same(t));
  FOR i IN 1 .. cardinality(links) BY 2 LOOP
    IF NOT was.has(links[i + 1]) THEN RETURN; END IF;
    removal := removal || format(' AND EXISTS (SELECT 1 FROM was.%I x WHERE x.id = p.%I)', links[i + 1], links[i]);
  END LOOP;
  EXECUTE removal;
END $$;

-- Staff sign in again, and email that was waiting then has been sent since.
DELETE FROM public.staff_session;
DELETE FROM public.staff_login_code;
DELETE FROM public.verification;
DELETE FROM public.email_job WHERE state = 'queued';
DO $$
BEGIN
  -- A device that was signed out since, and an unused way into Admin, must not work again.
  IF was.has('session') THEN PERFORM was.remove('session'); ELSE DELETE FROM public.session; END IF;
  -- An address that was taken off the list of invited people stays off it.
  IF was.has('signup_invite') THEN PERFORM was.remove('signup_invite'); END IF;
  IF NOT was.has('staff_invite') THEN DELETE FROM public.staff_invite WHERE "acceptedAt" IS NULL; END IF;
END $$;
SELECT was.follow('user');
-- A photo that its owner or staff removed since the backup stays gone (D-092).
SELECT was.remove('profile_photo', 'userId', 'user');
DO $$
BEGIN
  IF to_regclass('public.profile_photo') IS NOT NULL THEN
    EXECUTE 'DELETE FROM public.profile_photo p USING public."user" u WHERE u.id = p."userId" AND u."photoOff"';
  END IF;
END $$;
SELECT was.remove('class_member', 'classId', 'classroom', 'userId', 'user'),
  was.remove('class_removal', 'classId', 'classroom', 'userId', 'user'),
  was.remove('board_member', 'boardId', 'board', 'userId', 'user'),
  was.remove('class_invite', 'classId', 'classroom'),
  was.remove('meeting_invite', 'meetingId', 'meeting'),
  was.remove('meeting_visit', 'meetingId', 'meeting', 'userId', 'user'),
  -- A lesson that was deleted, and a voice that was taken out, stay gone (D-095).
  was.remove('replay_voice', 'replayId', 'lesson_replay', 'userId', 'user'),
  was.remove('lesson_replay', 'meetingId', 'meeting', 'authorId', 'user');
SELECT was.follow(t) FROM unnest(ARRAY['guardian_request', 'staff_member', 'staff_invite', 'user_report',
  'brake', 'signup_invite', 'meeting', 'meeting_attendee', 'lesson_replay', 'classroom', 'class_member', 'class_removal', 'board', 'board_member',
  'direct_message', 'notification_setting']) t;
SELECT was.add(t) FROM unnest(ARRAY['guardian_request', 'staff_member', 'staff_invite', 'user_report',
  'brake', 'signup_invite', 'user_block', 'meeting_attendee', 'class_member', 'class_removal', 'board_member', 'notification_setting',
  'meeting_visit', 'policy_acceptance', 'reminder_sent', 'email_job', 'audit_event']) t;
-- Accounts made since the backup are gone. While new accounts are by invitation, their addresses go
-- on the list of invited people, or nobody of them could come back (D-072).
DO $$
DECLARE late int;
BEGIN
  IF to_regclass('public.signup_invite') IS NULL
    OR NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'was' AND table_name = 'user' AND column_name = 'email')
  THEN RETURN; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.brake WHERE key = 'invite_only' AND "on") THEN RETURN; END IF;
  INSERT INTO public.signup_invite (id, email)
  SELECT gen_random_uuid()::text, lower(w.email) FROM was."user" w
  WHERE w.status IN ('active', 'pending_guardian') AND w."deletionRequestedAt" IS NULL
    AND NOT EXISTS (SELECT 1 FROM public."user" p WHERE p.id = w.id OR lower(p.email) = lower(w.email))
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS late = ROW_COUNT;
  IF late > 0 THEN
    RAISE WARNING '% people joined after the backup and have to make their account again: see Admin, Who can join', late;
  END IF;
END $$;
DO $$
DECLARE missing int;
BEGIN
  IF NOT was.has('user') OR NOT was.has('audit_event') THEN RETURN; END IF;
  -- Erased since the backup: the jobs erase them again within minutes of the start, with
  -- everything that belongs to them. Someone too young is erased without a trace, and only before
  -- the account was finished.
  UPDATE public."user" p SET "deletionRequestedAt" = now() AT TIME ZONE 'UTC' - interval '31 days'
  WHERE NOT EXISTS (SELECT 1 FROM was."user" w WHERE w.id = p.id)
    AND ((p."onboardedAt" IS NULL AND NOT was.has('undoing')) OR EXISTS (
      SELECT 1 FROM was.audit_event e WHERE e."targetId" = p.id AND e.action IN ('account_erased', 'guardian_declined')));
  SELECT count(*) INTO missing FROM public."user" p
  WHERE NOT EXISTS (SELECT 1 FROM was."user" w WHERE w.id = p.id)
    AND (p."deletionRequestedAt" IS NULL OR p."deletionRequestedAt" > now() AT TIME ZONE 'UTC' - interval '30 days');
  IF missing > 0 AND NOT was.has('undoing') THEN
    RAISE WARNING '% people are back who were gone without having been erased', missing;
  END IF;
END $$;
DROP SCHEMA was CASCADE;
SQL
  psql -d "$to" -qAt -v ON_ERROR_STOP=1 --single-transaction -f "$sql" 2>"$dir/said" >/dev/null || {
    cat "$dir/said" >&2
    [ "${3:-}" != undo ] || stop "The database from before is damaged, so there is no way back to it. Nothing has changed."
    stop "What was decided since the backup could not be carried over. Nothing has changed. To go on without it: restore.sh switch --as-is"
  }
  sed -n 's/.*WARNING: */restore: /p' "$dir/said"

  if [ "$people" = 0 ]; then
    say "nothing was carried over from the database before. Everyone has to sign in again."
    say "accounts erased or paused since the backup are back, and reminders may be sent twice."
    say "look at Admin, Staff: someone removed since the backup is back too."
  elif [ -n "$unread" ]; then
    say "these could not be read, so what changed in them since the backup is lost:$unread"
    say "see docs/RUNBOOKS.md, section 3, before you start Connect again."
  elif [ "${3:-}" = undo ]; then
    say "accounts erased or paused, and people blocked, since the switch stay that way."
    say "people who were taken out of a class or a board since the switch are back in it."
  else
    say "accounts erased or paused, devices signed out, people blocked or removed, and paused features stay as they were."
  fi
}

load() {
  file="$FILES/$(basename "$1")"
  [ -f "$file" ] || stop "There is no $file. See: restore.sh list"
  dropdb --if-exists --force "$NEW"
  dropdb --if-exists --force "$PART"
  createdb "$PART"
  if ! pg_restore -d "$PART" --no-owner --exit-on-error "$file"; then
    dropdb --if-exists --force "$PART"
    stop "This backup could not be read. Try the one before."
  fi
  ask postgres "COMMENT ON DATABASE \"$PART\" IS '$(date +%s)'"
  ask postgres "ALTER DATABASE \"$PART\" RENAME TO \"$NEW\""
  say "loaded $(basename "$file") into $NEW:"
  ask "$NEW" "SELECT '  ' || count(*) || ' people, the newest from ' || coalesce(max(\"createdAt\")::timestamp(0)::text, 'never') || ' UTC' FROM \"user\""
  ask "$NEW" "SELECT '  ' || count(*) || ' meetings' FROM meeting"
  ask "$NEW" "SELECT '  ' || count(*) || ' classes' FROM classroom"
  ask "$NEW" "SELECT '  last thing that happened: ' || coalesce(max(\"createdAt\")::timestamp(0)::text, 'nothing') || ' UTC' FROM audit_event"
  say "nothing has changed for Connect yet. If this looks right: restore.sh switch"
}

# swap IN KEPT: IN becomes the database in use, and that one gets the name KEPT. Both or neither.
swap() {
  if exists "$DB"; then
    ask postgres "ALTER DATABASE \"$DB\" RENAME TO \"$2\"; ALTER DATABASE \"$1\" RENAME TO \"$DB\""
  else
    ask postgres "ALTER DATABASE \"$1\" RENAME TO \"$DB\""
  fi
}

switch() {
  exists "$NEW" || stop "Load a backup first: restore.sh load FILE"
  quiet
  if exists "$OLD"; then
    stop "$OLD is still there from an earlier restore. If Connect works well now and you no longer need it: restore.sh clean, then load again."
  fi
  loaded=$(ask postgres "SELECT coalesce(shobj_description(oid, 'pg_database'), '0') FROM pg_database WHERE datname = '$NEW'")
  case "$loaded" in *[!0-9]*) loaded=0 ;; esac
  [ $(($(date +%s) - loaded)) -lt 86400 ] || stop "This backup was loaded more than a day ago. Load it again, or a newer one."
  if [ "${1:-}" = --as-is ]; then
    carry "" "$NEW"
    ask postgres "COMMENT ON DATABASE \"$NEW\" IS 'as-is'"
  else
    carry "$DB" "$NEW"
    ask postgres "COMMENT ON DATABASE \"$NEW\" IS 'carried'"
  fi
  swap "$NEW" "$OLD"
  say "done. The database from before is kept as $OLD."
  say "start Connect again, then make a new backup: backup.sh once"
}

undo() {
  exists "$OLD" || stop "There is no database from before to go back to."
  quiet
  if exists "$UNDONE"; then stop "$UNDONE is still there from an earlier undo. Remove it first: dropdb -h $PGHOST -U $PGUSER $UNDONE"; fi
  # After --as-is the database in use never knew what was decided before, so it has no say here.
  if [ "$(ask postgres "SELECT shobj_description(oid, 'pg_database') FROM pg_database WHERE datname = '$DB'")" = as-is ]; then
    say "Connect was switched with --as-is: decisions made since then are not carried back."
    carry "" "$OLD" undo
  else
    carry "$DB" "$OLD" undo
  fi
  swap "$OLD" "$UNDONE"
  say "Connect uses the database from before again. The one it used until now is kept as $UNDONE."
}

clean() {
  exists "$DB" || stop "There is no $DB, so one of the others is needed. See docs/RUNBOOKS.md, section 3."
  for name in "$PART" "$NEW" "$OLD" "$UNDONE"; do
    if exists "$name"; then
      dropdb --force "$name"
      say "removed $name."
    fi
  done
  say "only the database in use is left."
}

case "${1:-}" in
  # By the date in the name: a copied file has a new date of its own.
  list) (cd "$FILES" && find . -maxdepth 1 -name '*.dump' | sort -r | xargs -r du -h) | sed 's#\./##' ;;
  load) [ -n "${2:-}" ] || stop "Which one? See: restore.sh list"; load "$2" ;;
  switch) switch "${2:-}" ;;
  undo) undo ;;
  clean) clean ;;
  *) stop "Use: restore.sh list | load FILE | switch | undo | clean" ;;
esac
