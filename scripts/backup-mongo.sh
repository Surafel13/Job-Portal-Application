#!/usr/bin/env bash
set -euo pipefail

# Creates a compressed, timestamped mongodump archive of the application database
# from the running self-hosted MongoDB container.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
BACKUP_DIR="${BACKUP_DIR:-$ROOT_DIR/backups}"

mkdir -p "$BACKUP_DIR"

TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT_FILE="$BACKUP_DIR/jobverse-mongo-${TIMESTAMP}.archive.gz"

cd "$ROOT_DIR"

docker compose exec -T mongodb sh -c \
  'mongodump --username "$MONGO_INITDB_ROOT_USERNAME" --password "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin --db "$MONGO_INITDB_DATABASE" --archive --gzip' \
  > "$OUT_FILE"

chmod 600 "$OUT_FILE"
echo "Backup written to: $OUT_FILE ($(du -h "$OUT_FILE" | cut -f1))"
