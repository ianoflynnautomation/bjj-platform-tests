#!/usr/bin/env bash
# Print the app stack's logs when the playwright-fix agentic workflow fails.
#
#   .github/aw/app-logs.sh <app checkout dir>
set -uo pipefail

app_dir="${1:?usage: app-logs.sh <app checkout dir>}"
cd "$app_dir" || exit 0
docker compose logs --no-color --tail=300 || true
