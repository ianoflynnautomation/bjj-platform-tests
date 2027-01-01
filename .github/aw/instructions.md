# Repository overlay — gh-aw (bjj-platform-tests)

Loaded by `spec-review` and `playwright-fix` after the constitution. Overrides
upstream defaults where they conflict.

## Engine and writes

- Engine is Claude Code (`engine: claude`). Authenticate with repository
  secret `ANTHROPIC_API_KEY` (or Anthropic WIF).
- Off by default. Each workflow has `if: vars.AGENTS_CI_ENABLED == 'true'`, so it runs
  only when that repository variable is `true`. Agents normally run locally, in the dev
  container, with no API key.
- Agent jobs stay read-only. Test patches go through
  `safe-outputs.create-pull-request` with an `allowed-files` allowlist.
  A reproduced app defect goes through `safe-outputs.create-issue` on
  `ianoflynnautomation/bjj-platform` (label `type/fix`). A repeat comments on that
  issue. Never edit or push the app repo.
- Never commit or push with `git` from the agent.

## Playwright CI is not this workflow

`CI` in this repo is lint + typecheck. Acceptance shards run from
`bjj-platform` via `bjj-platform-ci-templates`. Do not trigger `playwright-fix`
on `workflow_run` of local `CI` — that is not a Playwright failure.

Healing inputs, in order:

1. Explicit `workflow_dispatch` run id / artifact URL
2. Playwright JSON report (`results.json`) already uploaded by the caller
3. atest evidence under `.atest/evidence` if the extra-output mount exists

Use `@aplaytest/*` (the `atest` repo) for classify / heal / score. Do not
re-run the full suite inside the agent job.

`playwright-fix` may re-run the **failing tests only**, against the Docker
stack its `steps:` start on loopback (`APP_ENV=docker`, no auth). Send each
failure to the `playwright-test-investigator` subagent (Playwright CLI, not MCP),
which changes nothing. When the test is at fault, give its diagnosis to
`playwright-test-generator` (UI) or `playwright-api-tester` (API). A test that passes on the stack but
failed upstream is environment or flake evidence, not a clean bill of health.

## Specs

- Acceptance specs: `specs/features/`.
- Constitution: `.specify/memory/constitution.md`.
- Playwright rules: `AGENTS.md` (§ Test conventions, § Guardrails). There is no separate digest.
- Product architecture and Mongo contracts: `bjjeire-java/specs/` (read via
  GitHub if needed; do not copy them into this repo).

## Suite rules for `spec-review`

The kit's `spec-review` template checks the generic rules. Also comment when:

- Search assertions omit `expectResultCount(1)` after a unique `searchFor`.
- Partial names are derived with `name.slice` instead of `SEEDED_*_PARTIAL_NAME`.
- A bare `page.goto` is used for an app route instead of `gotoRoute` or `gotoAppShell`.
- The feature-flag API is asserted (flags are pinned by a fixture, never asserted).
- The change belongs in `bjj-platform` (an app bug) rather than this suite.

## Suite rules for `playwright-fix`

- An app defect issue uses the field labels of `bjj-platform`'s
  `.github/ISSUE_TEMPLATE/acceptance-defect.yml` as `###` headings. Never add an `agent:*` label.
- Also read `specs/system-architecture.md` (CI attachment and atest notes).
- Prefer the atest evidence bundle (ARIA snapshot, network ledger, page-object intent),
  then `results.json` (the same adapter path as `aplaytest history ingest --playwright-json`).
  Do not vendor atest and do not run `aplaytest ci generate`.
- An allowed repair includes adding a missing `gotoRoute` in place of a bare navigation.
- The stack is started by `.github/aw/start-app.sh`: frontend `http://localhost:3000`, API
  `http://localhost:5003`, health check `http://localhost:5003/health`, `APP_ENV=docker`
  (no auth). App logs on failure: `.github/aw/app-logs.sh`.

## Compile

```sh
gh aw compile spec-review playwright-fix
```

Keep `.github/workflows-aw/<id>.md` and `.github/workflows/<id>.md` identical.
