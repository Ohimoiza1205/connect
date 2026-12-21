#!/bin/sh
# Daily database backup (Phase 19 prep). Keeps the newest 14 files in /backups.
set -eu
while true; do
  file="/backups/connect-$(date -u +%Y-%m-%dT%H%M).sql.gz"
  if pg_dump -h postgres -U connect -d connect --no-owner | gzip > "$file.part"; then
    mv "$file.part" "$file"
    echo "backup: wrote $file"
  else
    rm -f "$file.part"
    echo "backup: failed" >&2
  fi
  ls -1t /backups/connect-*.sql.gz 2>/dev/null | tail -n +15 | xargs -r rm -f
  sleep 86400
done
