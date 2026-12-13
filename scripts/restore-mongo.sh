#!/usr/bin/env bash
set -euo pipefail

# Restores a compressed mongodump archive into the running self-hosted MongoDB container.
# Usage: ./scripts/restore-mongo.sh backups/jobverse-mongo-YYYYMMDDTHHMMSSZ.archive.gz [--drop]

if [[ $# -lt 1 ]]; then
  echo "Usage: $0 <archive.gz> [--drop]" >&2
  exit 1
fi

ARCHIVE_PATH="$1"
DROP_FLAG="${2:-}"

if [[ ! -f "$ARCHIVE_PATH" ]]; then
  echo "Backup archive not found: $ARCHIVE_PATH" >&2
  exit 1
fi

EXTRA_ARGS=""
if [[ "$DROP_FLAG" == "--drop" ]]; then
  EXTRA_ARGS="--drop"
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

cd "$ROOT_DIR"

docker compose exec -T mongodb sh -c \
  "mongorestore --username \"\$MONGO_INITDB_ROOT_USERNAME\" --password \"\$MONGO_INITDB_ROOT_PASSWORD\" --authenticationDatabase admin --nsInclude=\"\${MONGO_INITDB_DATABASE}.*\" $EXTRA_ARGS --archive --gzip" \
  < "$ARCHIVE_PATH"

echo "Restore completed from: $ARCHIVE_PATH"
