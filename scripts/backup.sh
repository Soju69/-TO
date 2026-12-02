#!/bin/sh
set -eu

if [ "$#" -ne 1 ]; then
  printf '%s\n' 'Usage: scripts/backup.sh BACKUP_DIRECTORY' >&2
  exit 2
fi

umask 077
backup_dir=$1
mkdir -p "$backup_dir"
stamp=$(date -u '+%Y%m%dT%H%M%SZ')
temporary=$(mktemp "$backup_dir/.studio-XXXXXXXX")
trap 'rm -f -- "$temporary"' EXIT HUP INT TERM
docker compose -f compose.production.yml exec -T db pg_dump -U studio -Fc studio > "$temporary"
test -s "$temporary"
mv -- "$temporary" "$backup_dir/studio-$stamp.dump"
