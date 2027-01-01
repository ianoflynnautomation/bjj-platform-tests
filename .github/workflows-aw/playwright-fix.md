---
emoji: 🩹
name: playwright-fix
description: Propose a test-only fix for failing Playwright tests, reproduced against a local copy of the app
on:
  workflow_dispatch:
    inputs:
      run_id:
        description: GitHub Actions run ID of the failed Playwright job (usually bjjeire-java CI)
        required: false
      artifact_name:
        description: Artifact that contains results.json or other test evidence
        required: false
      reproduce:
        description: Start the app so the agents can re-run and debug the failing tests
        type: boolean
        default: true
      app_ref:
        description: Git ref of ianoflynnautomation/bjj-platform to build the stack from
        required: false
        default: main
# Off by default. Agents run locally; see AGENTS.md, "Agent handoff".
if: vars.AGENTS_CI_ENABLED == 'true'
permissions:
  contents: read
  pull-requests: read
  issues: read
  actions: read
engine: claude
strict: true
timeout-minutes: 45
concurrency:
  # Each dispatch gets its own slot, so two fix requests never cancel each other.
  job-discriminator: ${{ github.run_id }}
env:
  PLAYWRIGHT_HTML_OPEN: never
  APP_ENV: docker
  BASE_URL: http://localhost:3000
  API_URL: http://localhost:5003
  ACCEPT_INVALID_CERTS: 'true'
network:
  allowed: [defaults, github, local]
tools:
  github:
    mode: gh-proxy
    toolsets: [default]
  bash:
    - 'npx playwright test:*'
    - 'npx playwright cli:*'
    - 'npm run lint'
    - 'npm run typecheck'
    - 'npm run spec:check:*'
    - 'npx oxlint:*'
    - 'npx prettier:*'
    - 'npm run trace:correlate:*'
    # Not every subcommand: an agent may not approve a scenario or accept a finding.
    - 'npm run agentic -- status:*'
    - 'npm run agentic -- show:*'
    - 'npm run agentic -- measure:*'
    - 'npm run agentic -- classify:*'
    - 'npm run agentic -- gate:*'
    - 'curl:*'
    - 'kill:*'
    - 'unzip:*'
    - cat
    - ls
    - find
    - grep
    - head
    - tail
    - wc
    - 'jq:*'
steps:
  - name: Set up Node
    uses: actions/setup-node@v7
    with:
      node-version: 24
      cache: npm
  - name: Install test dependencies
    run: npm ci
  - name: Install Playwright Chromium
    if: inputs.reproduce
    run: npx playwright install --with-deps chromium
  - name: Check out the app
    if: inputs.reproduce
    uses: actions/checkout@v7
    with:
      repository: ianoflynnautomation/bjj-platform
      ref: ${{ inputs.app_ref }}
      path: .app
      persist-credentials: false
  - name: Start and seed the app
    if: inputs.reproduce
    # Starts and seeds the Docker stack; writes only non-secret values to $GITHUB_ENV.
    run: ./.github/aw/start-app.sh .app
post-steps:
  - name: App logs on failure
    if: failure() && inputs.reproduce
    run: ./.github/aw/app-logs.sh .app || true
safe-outputs:
  create-pull-request:
    title-prefix: 'fix(test): '
    labels: [playwright-heal]
    # Never the feature specs: a repair may not change what judges the test.
    allowed-files:
      - 'tests/**'
      - 'src/ui/**'
      - 'src/api/**'
  create-issue:
    title-prefix: 'fix: '
    labels: [type/fix]
    allowed-labels: [type/fix]
    max: 5
    target-repo: ianoflynnautomation/bjj-platform
    deduplicate-by-title: true
  add-comment:
    max: 5
    target: '*'
    target-repo: ianoflynnautomation/bjj-platform
---

# Playwright fix

## Task

Repair **this repository's tests** from evidence. Do not change the product.

Read, in this order:

0. `.specify/memory/constitution.md`.
1. `agentic.config.json` at the repository root. Every `{placeholder}` below is one of its
   values; the table is under "Repository configuration" in the shared agent policy
   (`references/policy.md` in the `agentic-testing` skill).
2. `AGENTS.md`, then the shared agent policy.
3. `.github/aw/instructions.md`, if present: this repository's extra rules for this job.
4. The `{conventionsSkill}` and `{environmentsSkill}` skills.
5. `{featureSpecs}/<feature>.md` for each failing feature.

Dispatch inputs:

- run id: `${{ github.event.inputs.run_id }}`
- artifact: `${{ github.event.inputs.artifact_name }}`

If a run id is present, use `gh` to inspect that run and download its artifacts
(`results.json`, the blob or HTML report, traces). Prefer, in order: a trace or evidence
bundle, the JSON report, then `test-results/**/error-context.md`. Do not re-run the
full suite in this job.

## Reproduce and debug

When the dispatch input `reproduce` is `${{ github.event.inputs.reproduce }}` and true,
the job has already started and seeded the app and installed Chromium. Confirm the app
answers (the health check in `{environmentsSkill}`) before anything else; if it does
not, fall back to the evidence only and say so.

Hand each failing test to the `playwright-test-investigator` agent with its evidence. It
re-runs only that test, debugs a UI test with `npx playwright cli`, and returns a class, a
cause and the repair to make. It changes nothing. When the class is `test` or
`intermittent`, hand its whole diagnosis to `playwright-test-generator` (UI) or
`playwright-api-tester` (API), which makes the repair and a passing run repeated
`project.repeatEach` times. Never run more than the failing tests. A test that passes here but failed upstream is environment or flake
evidence, not proof that the test is fine; report it that way.

The `playwright-test` MCP server is not available in this job; the investigator's CLI flow is
the only browser access, and the generator repairs from the diagnosis without it. Close every browser and stop every background run before you
finish.

## Allowed repairs

- A locator that drifted (test id, role, page-object method).
- A missing navigation helper or web-first assertion in place of a timeout.
- A page-object helper that still asserts the same business outcome.

## Forbidden

- Weakening an assertion to match an application bug.
- Adding `test.skip`, `test.fixme`, `test.only` or `@quarantine`.
- Regenerating snapshot baselines unless the dispatch text says the change is visual.
- Editing anything outside `allowed-files`, or anything in `protectedPaths`.
- Opening a pull request against, or editing, the app repository. A reproduced app
  defect is an issue there, through `create_issue` or `add_comment` only.
- Introducing `waitForTimeout`.
- Editing a feature spec. A spec that looks wrong is a finding: report it with `noop`.

## Required effects

- **Test defect:** `create-pull-request` with a focused patch. The body cites the
  failing title, project and evidence, and the before and after runs.
- **Application defect reproduced here:** do not patch tests. Search open issues in
  `{issueRepository}`; comment on a match with the new evidence, otherwise
  `create_issue`. The title is the visitor-visible defect (the workflow adds `fix: `).
  The body names the requirement issue from `Covers:`, the spec path, steps, expected,
  actual, the environment, the app ref and the trace. One defect, one issue.
- **Not reproduced, or the app did not start:** `noop` with the finding. Open no issue.
- **Artifacts missing:** `noop` saying what the caller must upload.

## No-op

Call `noop` when there is no failure, the only failures are environment faults, or a
repair would be speculative. Do not approve or merge.
