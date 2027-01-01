#!/usr/bin/env bash
# Start and seed the app's Docker stack for the playwright-fix agentic workflow.
#
#   .github/aw/start-app.sh <app checkout dir>
#
# Contract (node_modules/playwright-agentic-kit/workflows/playwright-fix.md): start the app, wait until it is
# healthy, seed it, and append only non-secret values to $GITHUB_ENV. The agent job can
# read $GITHUB_ENV, so secrets (the generated Mongo password) never go there.
set -euo pipefail

app_dir="${1:?usage: start-app.sh <app checkout dir>}"
cd "$app_dir"

export COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.yml:docker-compose.override.java-local.yml:docker-compose.override.ci.yml}"

# The app's pre-up script writes the stack's env (including a generated Mongo password)
# to $GITHUB_ENV. Point it at a temp file instead, and load it only into this shell.
stack_env="${RUNNER_TEMP:-/tmp}/stack.env"
GITHUB_ENV="$stack_env" ./.github/scripts/smoke-pre-up.sh
set -a
# shellcheck source=/dev/null
. "$stack_env"
set +a

docker compose up -d --build --wait --wait-timeout 300
curl --fail --silent --show-error --retry 30 --retry-connrefused --retry-all-errors \
  --retry-max-time 120 http://localhost:5003/health >/dev/null
docker compose run --rm seeder

# Non-secret values only: what app-logs.sh and the agent need to reach the stack.
{
  echo "COMPOSE_FILE=$COMPOSE_FILE"
  echo "COMPOSE_PROJECT_NAME=${COMPOSE_PROJECT_NAME:-}"
  echo "COMPOSE_PROFILES=${COMPOSE_PROFILES:-}"
} >> "${GITHUB_ENV:?GITHUB_ENV is set by GitHub Actions}"
