#!/usr/bin/env bash
set -euo pipefail

# Migrates an existing MongoDB Atlas database into the self-hosted MongoDB container.
# Usage:
#   ATLAS_DATABASE_URL="mongodb+srv://user:pass@cluster.mongodb.net/job-portal" ./scripts/migrate-atlas-to-local.sh
#
# Note: Runs mongodump inside a temporary container on the default bridge (outbound internet)
# and pipes directly into the running self-hosted `mongodb` container on the isolated backend network.

if [[ -z "${ATLAS_DATABASE_URL:-}" ]]; then
  echo "Error: ATLAS_DATABASE_URL environment variable is required." >&2
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

cd "$ROOT_DIR"

if [[ -f .env ]]; then
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
fi

TARGET_DB="${MONGO_DB:-jobportal}"
SOURCE_DB="${ATLAS_SOURCE_DB:-$(node -e "const u = new URL(process.env.ATLAS_DATABASE_URL); console.log(u.pathname.replace(/^\//, '') || 'job-portal');")}"

echo "Migrating collections from Atlas DB '${SOURCE_DB}' -> self-hosted DB '${TARGET_DB}'..."

docker run --rm -e ATLAS_URI="$ATLAS_DATABASE_URL" "mongo:${MONGO_VERSION:-7}" \
  sh -c 'mongodump --uri="$ATLAS_URI" --archive --gzip' \
| docker compose exec -T mongodb sh -c \
  "mongorestore --username \"\$MONGO_INITDB_ROOT_USERNAME\" --password \"\$MONGO_INITDB_ROOT_PASSWORD\" --authenticationDatabase admin --nsFrom=\"${SOURCE_DB}.*\" --nsTo=\"${TARGET_DB}.*\" --drop --archive --gzip"

echo "Atlas -> self-hosted migration complete."
