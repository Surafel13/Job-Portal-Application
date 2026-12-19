#!/usr/bin/env bash
set -euo pipefail

# Open an interactive MongoDB shell inside the Docker Compose mongodb service
# without exposing port 27017 publicly.
docker compose exec mongodb mongosh
