---
name: suite-environments
description: How this suite runs. Covers local targets, the API rate limit, the dev container, live AKS dev (origins, Cloudflare Access, when an Entra Bearer is attached), Playwright projects and their filters, auth artefacts, APP_ENV profiles, CI workflows and runners, AKS environments, agentic workflows, Squash TM publishing, OpenTelemetry tracing and the MCP versus CLI browser tooling. Use when a run cannot reach the app, every feature route redirects to /about, a dev run returns 401 or a Cloudflare login, a project or filter is in question, or you are changing CI, environments, Squash or tracing. For how to write tests use suite-conventions.
---

# Suite environments

## Local runs

Local runs need the app reachable: minikube via
`kubectl port-forward -n bjj-platform-app service/bjj-frontend 8080:80`, then
`APP_ENV=local BASE_URL=http://127.0.0.1:8080 API_URL=http://127.0.0.1:8080 npm run <script>`
(or rely on the gitignored `.env`). Local runs abort on first failure (`maxFailures: 1`).

**Check the API rate limit before running the full suite.** Through a port-forward
every worker shares one per-IP bucket, so a low limit 429s the suite: API specs
fail outright, and because the app's flags are fail-closed a 429 on
`/featureflag` silently redirects every feature route to `/about`.
`bjj-platform-deploy`'s `values-local.yaml` already sets `RATE_LIMIT_ENABLED: "false"`,
so a cluster deployed per that repo's `LOCAL_DEVELOPMENT.md` is fine. A minikube
deployed with dev/ephemeral values instead runs `RATE_LIMIT_PERMIT_LIMIT: 30`,
which is far too low. Verify and patch the live release:

```sh
kubectl get cm -n bjj-platform-app bjj-api \
  -o jsonpath='{.data.RATE_LIMIT_ENABLED}/{.data.RATE_LIMIT_PERMIT_LIMIT}{"\n"}'
# if rate-limited, raise it (reverts on the next `helm upgrade`):
kubectl patch cm -n bjj-platform-app bjj-api --type merge \
  -p '{"data":{"RATE_LIMIT_PERMIT_LIMIT":"500"}}'
kubectl rollout restart deploy/bjj-api -n bjj-platform-app
```

## Dev container

`.devcontainer/` builds on the **pinned CI image**
(`mcr.microsoft.com/playwright:v1.65.1-noble`), not a generic Node image: browsers
come pre-installed, and `-linux.png` baselines regenerated inside it match what CI
compares. The tag must track `@playwright/test` — Renovate's `playwright` group
covers this Dockerfile too.

The app under test still runs on the **host**. A local feature
(`.devcontainer/features/host-relay/`) starts a TCP relay from the container's
entrypoint so `localhost:8080` (and 3000/5000/5003/4318/8025) reaches the same port on
the host — the app needs a `localhost` origin for MSAL's secure-context check, so
`host.docker.internal` is not a substitute. It has to be an entrypoint, not a
`postStartCommand`: lifecycle hooks run in a `docker exec` whose leftovers the CLI
kills. `node_modules` is a named volume — the host tree holds darwin-arm64 binaries.
The host's `~/Sources/bjjeire-java` is bind-mounted read-write at
`/workspaces/bjjeire-java`; the folder must exist or the container will not start.
Details in `.devcontainer/README.md`.

Specs that check a mail read it from Mailpit through `expectMailReceived` (`@ui/support`). `MAILPIT_URL` says where it
is and defaults to `http://localhost:8025` for local and docker. A stack without Mailpit fails those specs, and the
message names the variable. Forwarding the port is in `.devcontainer/README.md`.

## Live AKS dev

`npm run test:dev` and `npm run test:dev:api` set `APP_ENV=dev` and call the long-lived cluster. Set origins only: `BASE_URL=https://dev.bjjeire.com`, `API_URL=https://api-dev.bjjeire.com`. Specs add the path. A path already on `BASE_URL` is appended twice.

`scripts/refresh-env.sh dev` writes gitignored `.env.dev.local` (mode 0600) from Terraform outputs. Load order is `.env.dev.local`, `.env.dev`, `.env.local`, `.env`, and the first definition of a variable wins. Staging uses `scripts/refresh-env.sh staging` and the same rules, and only as an explicit task. Do not point the suite at production. Ephemeral and PR preview jobs live in `bjj-platform` and `bjj-platform-ci-templates`.

Cloudflare Access sits in front of both hosts. When `CF_ACCESS_CLIENT_ID` and `CF_ACCESS_CLIENT_SECRET` are set, every request sends `CF-Access-Client-Id` and `CF-Access-Client-Secret`. Without that pair the edge redirects to `bjjeire.cloudflareaccess.com`.

A laptop (no `CI`, no `AZURE_FEDERATED_TOKEN_FILE`, no `KUBERNETES_SERVICE_HOST`) leaves the Entra Bearer off. Listing GETs are `permitAll`. An Entra v2 client-credentials token uses the API app client id as `aud`, and Spring on dev expects `api://bjjeire-api-dev`, so a Bearer on a laptop is a 401 (`WWW-Authenticate: Bearer … aud claim is not valid`). Leave `PW_UI_ENTRA_AUTH` unset. `api-setup` still runs: it checks the Cloudflare pair and mints a token only when API auth is required. The cache is `playwright/.auth/api-token.json`.

The Bearer is attached when the process is CI or in-cluster and `APP_ENV` is `dev` or `staging`. Docker stays unauthenticated, including in CI. After the API accepts `api://bjjeire-api-dev`, a laptop can force the Bearer with `API_AUTH_REQUIRED=true npm run test:dev:api`.

A 401 with an empty body is the edge or a rejected JWT. A request that sends only the Cloudflare pair to `https://api-dev.bjjeire.com/api/v1/bjjevent?page=1&pageSize=2`, and the same pair to `https://dev.bjjeire.com/events`, returns 200.

## Playwright projects

| Project                                                          | Runs                                                            | Filter                                      |
| ---------------------------------------------------------------- | --------------------------------------------------------------- | ------------------------------------------- |
| `api`                                                            | `*.api.acceptance.spec.ts` (config: `playwright.api.config.ts`) | —                                           |
| `chromium-desktop`                                               | `*.ui.acceptance.spec.ts`                                       | excludes `@mobile`                          |
| `firefox-desktop`, `webkit-desktop`                              | UI specs                                                        | `@smoke` only, excludes `@mobile`           |
| `chromium-desktop-light`                                         | UI specs with `colorScheme: 'light'`                            | `@smoke` only, excludes `@mobile`, `@theme` |
| `chromium-wide`                                                  | UI specs at 1728×1117                                           | `@layout\|@wide`, excludes `@mobile`        |
| `snapshots`                                                      | `*.snapshot.acceptance.spec.ts`                                 | —                                           |
| `a11y`                                                           | `*.a11y.acceptance.spec.ts`                                     | —                                           |
| `a11y-light`                                                     | a11y specs with `colorScheme: 'light'`                          | —                                           |
| `mobile-iphone` (iPhone 16), `mobile-galaxy` (Galaxy S24)        | UI specs                                                        | `@smoke\|@mobile`                           |
| `perf` (only with `PW_PERF=true`)                                | `*.perf.acceptance.spec.ts`, one worker                         | —                                           |
| `chromium-desktop-billing-off` (only with `PW_BILLING_OFF=true`) | UI specs, one worker, no other project beside it                | `@billing-off`                              |

The two WebKit projects (`webkit-desktop`, `mobile-iphone`) also exclude `@desktop` tests tagged `@local-sign-in`: the staff
cookie is always `Secure`, and WebKit does not keep it over `http://localhost`. `mobile-iphone` also excludes the
`@admin` phone tests for the same reason, so they run on `mobile-galaxy` only.

Chromium desktop is the system of record. `perf` measures boot budgets (shell, first
content, LCP, CLS) per route under desktop and slow-4G throttling via CDP
(`src/ui/support/performance.ts`). It is opt-in so CI time and noise stay out of the
acceptance gate until its budgets are agreed. Vitals are read once LCP and CLS go quiet,
so late card images count, and first content means a card, the empty state or the About
page, never a list page's heading. On 2026-11-01 (Docker) every route passed, with CLS about 0.002. Firefox, WebKit, and light Chromium pay the
cross-browser/theme tax on `@smoke` only so the suite stays inside a 15-minute CI SLA
as the spec count grows. Wide is layout/nav, not a second copy of every catalog test.

The suite defaults to `colorScheme: 'dark'` (shared base config) — the app boots in dark
mode in every test. The `*-light` projects override to `colorScheme: 'light'` so the
light theme gets smoke UI + axe coverage; the app falls back to `prefers-color-scheme`
when no theme is stored. The theme-toggle spec (`@theme`) asserts the dark default, so it
is excluded from the light projects. Image snapshots stay dark-only — the snapshot path
template has no project segment, so light baselines would collide with dark ones.

CI workers default to 4 (not 100% of the box) so a single API is not the flake source.
Override with `PLAYWRIGHT_WORKERS`. UI Entra setup is skipped when `PW_UI_STORAGE_STATE`
points at a pre-built `storageState` file — shards must not each drive the login form.

Both auth artefacts live in the gitignored `playwright/.auth/`: `api-token.json`
(the Entra token cache — one entry, `0600`, written atomically so parallel workers
never read a half-written token) and `ui-user.json` (`STORAGE_STATE_PATH`, written
by the `setup` project). Both are caches: delete them to force a fresh mint or
sign-in. A cache from an earlier scope is ignored rather than reused, because the
scope is stored alongside the token.

## Browser tooling

The CLI skill is the official one bundled with this Playwright pin. Its canonical copy is [`.agents/skills/playwright-cli/SKILL.md`](../playwright-cli/SKILL.md). Refresh it with `npx playwright cli install --skills`. That writes through the `.claude/skills` symlink into `.agents/skills/playwright-cli/`. Do not also pass `--skills=agents`; that path is the same directory. Delete `.agents/skills/playwright-cli` first when the refresh must not keep stale files (the copy does not remove extras). Playwright MCP remains available when that server is connected. Specs generated from a session still follow the feature-slice rules below; snapshot refs are session-only.

The planner and generator use the `playwright-test` MCP server in `.mcp.json`
(`npx playwright run-test-mcp-server`, UI config, headless): their loops lean on
its seed, recorder log and per-step introspection. The healer uses
`npx playwright cli` instead: it runs the failing test with `--debug=cli` and
attaches, which gives the same paused page at a fraction of the tokens (snapshots
go to files, and no MCP tool schemas load), and it runs in any shell. The server sets
`PW_AGENT_SEED`, which adds the `agent-seed` project. Its `tests/agents/seed.spec.ts`
signs in, pins feature flags on and mounts the app shell before the agent takes over;
`tests/agents/explore.spec.ts` does the same and then parks on `page.pause()` with no
timeout, so the exploratory tester's `--debug=cli` session lasts as long as its charter. Without the variable the project does not
exist, so suite and CI runs never see the seed. The living spec is the plan: no
`specs/*.plan.md`. The CLI skill's `references/spec-driven-testing.md` describes
Playwright's own plan files and allows `test.fixme`. This suite's templates and
the healer win where they disagree. When `npx playwright init-agents` is re-run
after a Playwright bump, compare its output with these files and carry over new
tool names only; do not overwrite them. Keep `docs/agents.md` in step with the
agent files.

## Agentic workflows

Off by default: both run only when the repository variable `AGENTS_CI_ENABLED` is `true`. Agents normally run locally.

GitHub Agentic Workflows (sources under `.github/workflows-aw/`, compiled to
`.github/workflows/*.lock.yml`):

- `spec-review` — PR comment when tests and `specs/features/` disagree
- `playwright-fix` — test-only heal from atest / Playwright JSON evidence,
  reproduced on a local Docker stack by the `playwright-test-healer` subagent
  (`workflow_dispatch`; not hooked to this repo's lint `CI`). An app defect
  that run reproduced is an issue on `ianoflynnautomation/bjj-platform`

Healing evidence can also come from the `atest` repo, published as `@aplaytest/*`.
See that repo's `docs/11-adoption-bjjeire.md` and `docs/14-bjjeire-ci-integration.md`.
Do not run `aplaytest ci generate` here. This suite is invoked from `bjj-platform`
via `bjj-platform-ci-templates`. Phase-1 ingest reads the uploaded Playwright JSON.

Engine is Claude Code (`engine: claude`); the jobs need repository secret
`ANTHROPIC_API_KEY`. After editing workflow Markdown:
`gh aw compile spec-review playwright-fix`. Keep the `workflows-aw` and
`workflows` copies identical.

## Environments & CI

- `APP_ENV` selects the profile: `local` (minikube), `docker`, `dev`, `staging`.
  `.env` (gitignored) supplies `BASE_URL`/`API_URL` for local and docker. Dev and
  staging use `.env.<profile>.local` from `scripts/refresh-env.sh` (Live AKS dev).
- `ci.yml`: lint + typecheck on every push/PR.
- **Flag-dependent specs.** Specs that need the API's `Competitions` flag (BJJ Éire competitions, competitor
  accounts and registration) on carry `@competitions-on`; there is no `-off` set (the app's API integration
  tests own flag-off behaviour). `COMPETITIONS_FLAG=on|off` says which state the environment is in;
  `COMMON_GREP_INVERT` (`src/shared/config/playwright.ts`, next to `QUARANTINE_TAG`) excludes the tag for every
  project, UI and API, unless the value is `on`. Defaults live in `PROFILE_DEFAULTS.competitions`: on for local
  and docker (the acceptance stacks run with `FEATURE_COMPETITIONS=true`), off for dev and staging (gitops never
  sets it). A stack started with the compose default (off) needs `COMPETITIONS_FLAG=off`. Off or unset, the
  runner prints that it skips the tag. Each tagged spec still checks the flag endpoint in its Given step, so a wrong setting
  fails naming `COMPETITIONS_FLAG`. A project's own `grepInvert` replaces the config's: use
  `COMMON_GREP_INVERT` (the UI config's `excluding()` does). In the browser the flag is pinned, not read:
  `ALL_FEATURES_ENABLED` pins `Competitions: false` and `competitionsTestConfig` pins it on.
- **Merch shop.** Specs that need the API's `Merch` flag on carry `@merch-on`. It works like `@competitions-on`:
  `MERCH_FLAG=on|off` says which state the environment is in, `PROFILE_DEFAULTS.merch` is on for local and docker (both
  compose files default `FEATURE_MERCH` to true) and off for dev and staging, and `COMMON_GREP_INVERT` excludes the tag
  unless the value is `on`. Each tagged spec calls `merchSwitchedOnGiven` (`tests/features/stores/merch-switched-on.ts`
  for API, `merch-switched-on-ui.ts` for UI) in its Given step, so a wrong setting fails naming `MERCH_FLAG`. In the
  browser `ALL_FEATURES_ENABLED` pins `Merch: false`; `merchTestConfig` pins it on.
  Competitions and accounts specs, API and UI, use one shared helper instead: `featureSwitchedOnGiven(...flags)`, each
  `'Competitions'`, `'Merch'`, `'Booking'`, `'Billing'`, `'PointOfSale'`, `'FacilityAccess'`, `'MemberApp'`, `'Reporting'`, `'AttendanceAnalytics'`, `'RevenueForecasting'` or `'MemberInsights'`, from `@api/support` (`src/api/support/feature-switched-on.ts`). Call it in the
  describe whose tests need those flags (its `beforeAll` reads `/api/v1/featureflag`), and call the returned function in the Given step; it fails
  naming `COMPETITIONS_FLAG`, `MERCH_FLAG` or `GYM_EXTRAS_FLAG` for each flag the endpoint reports off.
- **Either flag (admin).** The admin area exists while `Competitions` or `Merch` is on, so its specs carry
  `@competitions-or-merch-on` instead of both flag tags. `competitionsOrMerchFlagExclusions` (`COMMON_GREP_INVERT`) excludes
  the tag only when `COMPETITIONS_FLAG` and `MERCH_FLAG` are both not `on`, and the runner prints both values. The Given
  step is `featureSwitchedOnGiven.any('Competitions', 'Merch')` (`@api/support`): it passes when the flag endpoint
  reports at least one on, and fails naming both environment variables and each flag's state otherwise.
- **Gym extras.** Specs that need the organisation's `Booking`, `Billing`, `PointOfSale`, `FacilityAccess`, `MemberApp`, `Reporting`, `AttendanceAnalytics`, `RevenueForecasting` or `MemberInsights` switches on carry `@gym-extras-on`.
  `GYM_EXTRAS_FLAG=on|off` says which state the environment is in, and `COMMON_GREP_INVERT` excludes the tag unless it is `on`.
  `PROFILE_DEFAULTS.gymExtras` is on for local and off for docker, dev and staging. The app's test seed switches on only Gym,
  Attendance, BeltTracking and Dashboard, so an owner switches these on **for every location** at `/admin/features` after a fresh seed (chosen locations are not
  enough: the till specs create their own location, and the check below only proves a flag is on somewhere). The booking,
  till and public-page specs call `featureSwitchedOnGiven` in a `beforeEach`, before their fixtures create records, so a wrong setting fails naming
  `GYM_EXTRAS_FLAG`. A test that mocks its page's data pins the flag in the browser instead and does not carry the tag. The check-in and
  entry specs check the switches at BJJ Éire itself, in the `deskMember` fixture (`desk-member.ts`), and also name the variable.
- **Local account sign-in.** Specs that need an account token carry `@local-sign-in`. The API's
  `POST /api/v1/local-sign-in/account` (`LocalSignInController`, local profile only, hidden from the OpenAPI document)
  issues one for any email. `LOCAL_SIGN_IN=on|off` says whether the environment has it; `PROFILE_DEFAULTS.localSignIn`
  is on for local and docker, off for dev and staging, and `COMMON_GREP_INVERT` excludes `@local-sign-in` when off (the
  runner prints why). Specs get a signed-in `competitor` from the feature's fixtures (`tests/features/competitions/fixtures.api.ts`
  for API, `fixtures.ts` for UI); see the data policy in `suite-conventions`.
- **Stripe test mode.** Specs that start a shop order or a sign-up payment and end it through Stripe's API carry `@stripe-paid`.
  `STRIPE_TEST_SECRET_KEY` (`sk_test_` or `rk_test_`) and `STRIPE_TEST_WEBHOOK_SECRET` (`whsec_`) are read through
  `src/shared/config/stripe-test.ts`; `COMMON_GREP_INVERT` excludes the tag unless both are set and the profile is local or docker
  (the runner prints why), and a non-test key fails the run by variable name, never by value. Never print either value.
  `src/api/support/stripe-test-mode.ts` expires a session at Stripe and sends the signed `checkout.session.expired` event;
  the shop's `shopPayment` fixture (`tests/features/stores/shop-payment.ts`) uses it in teardown. The API allows three unpaid orders
  per email and per client address, and every worker shares one address, so `@stripe-paid` tests (UI and API, any file) run only in
  the one-worker projects `chromium-desktop-stripe` and `api-stripe` (project-level `workers: 1`). `chromium-desktop` and `api` exclude
  the tag. Every hold is released in teardown, so the two projects together hold at most two or three unpaid orders, within the limit of three; they are not chained (a teardown project cannot have the `api-setup` dependency).
  Select the tests with `--project=chromium-desktop-stripe` (UI) or `--project=api-stripe`.
  The gym join specs (`gym-join.ui.acceptance.spec.ts`) also need a real event: the gym's payment account must be connected at
  `/admin/payments`, and the Stripe CLI must forward Connect events (`stripe listen --forward-connect-to …/api/v1/stripe/connect-webhook`,
  with `setup_intent.succeeded` and `payment_intent.succeeded` among its events). The `whsec_` it prints, the app's webhook secret and
  `STRIPE_TEST_WEBHOOK_SECRET` must be the same value. If they differ the app answers 400, the invoice stays "Due", and these specs fail
  at their billing step.
- **Billing off.** Specs that need Billing off at a location carry `@billing-off` as well as `@gym-extras-on`. The switch is one
  record for the organisation, so the fixture moves it from every location to chosen locations (all open ones except the
  test's own) and back in teardown. A location another test creates meanwhile would have Billing off, so these specs run only in
  `chromium-desktop-billing-off`, which exists when `PW_BILLING_OFF=true` (`npm run test:billing-off`), with nothing else running.
  While the variable is set, the UI and acceptance configs hold no other test project. `squash:sync` lists the acceptance config, so it
  sees these tests only with `PW_BILLING_OFF=true`, and then sees no others.
  `COMMON_GREP_INVERT` excludes the tag everywhere else, and the config throws for dev and staging. On docker `@gym-extras-on` is off by
  default, so they are skipped there. If a run is killed before
  teardown, set Billing back to every location at `/admin/features`; the fixture refuses to start from any other state.
- Reusable runners live in `bjj-platform-ci-templates`: `playwright-docker-tests.yml`
  (compose stack + shards, the app's PR `@smoke` gate: `api` and `chromium-desktop` each need at least one `@smoke` test,
  or that project fails with "No tests found") and `playwright-tests.yml` / `acceptance-gate.yml` (existing
  or Flux ephemeral AKS). The app repo pins those workflows by commit SHA; the SHA pins
  the **workflow logic only** — test code is always checked out from this repo's `main`.
  Bump the pin only when the workflow files themselves change.
- Provisioned AKS environments live in `bjj-platform-gitops` (`bjj-platform-preview`).
  Ephemeral values (`controller/values-ephemeral.yaml`) run two API/frontend replicas
  and a raised rate limit so sharded Playwright does not 429 the SUT.
  Callers use `bjj-platform-ci-templates` `acceptance-gate.yml` and
  `bjj-platform` `pr-env-validation.yml`.
- `lint-reusable.yml` gates workflow changes with actionlint + yamllint + zizmor
  (policy in `.github/zizmor.yml`: `actions/*` may float on tags, everything else
  SHA-pinned). Renovate (`renovate.json`) bumps `@playwright/test`, the Dockerfile
  base image, and the workflow default image in one grouped PR — they must match.
- Squash TM is an opt-in plugin ([docs/squash-tm.md](../../../docs/squash-tm.md); agent skill `squash-tm`).
  The running client is the npm package `@playwright-squash/playwright-squash`: `squash:sync`,
  `squash:run`, `squash:prune`, `squash:select`, and the results reporter load that package.
  Specs import `squash()` from `@squash/annotations`, which re-exports the package through
  `src/squash-package/annotations.ts`. The results reporter loads only when `SQUASH_TM_MODE` is set; CI publishes once from
  `merge-reports`, never per shard.
  Only tests tagged `@squash` sync. A test's Squash identity is a `@Squash_<id>` pin tag, or else its `spec#title path` in the
  case's automated test reference; the visible reference is a label such as `EVENTS-012`, and synced cases are Gherkin (manual ones stay Classic),
  assigned once from the feature folder. Every test sets its fields with
  `annotation: squash({ weight, status, nature, type })` from `@squash/annotations`
  (typed; values in docs/squash-tm.md). Settings cascade defaults < `squash-config.json` (and its `projects.<id>` section)
  < `SQUASH_TM_*` env < `--squash-*` CLI flags (one schema, `config-schema.ts`). Missing
  `SQUASH_TM_*` keys are filled from `.env` files for `SQUASH_TM_PROFILE`, otherwise `APP_ENV`.
  Auth is a personal API token in `SQUASH_TM_TOKEN` (env only; no username/password).
  The client's unit tests live in that package. The local Squash stack lives in `squash-tm/`.
- Observability is an opt-in plugin: `src/shared/otel/otel-reporter.ts` (a custom
  Playwright reporter) activates only when `OTEL_EXPORTER_OTLP_ENDPOINT` is set.
  Every test is the root span of its own **distributed trace**: fixtures inject a
  deterministic `traceparent` (derived from run id + test id + retry in
  `src/shared/otel/trace-context.ts`) into browser contexts and API requests, and
  the reporter mints the test span with the same ids — app spans nest under the
  test. Shards correlate via `test.run.id`. `traceAnnotations` puts the trace id
  (and a Grafana link when `GRAFANA_URL` is set) into the HTML report. CI passes
  endpoint/headers as optional secrets. Locally: `npm run otel:forward` + the env
  var; `npm run otel:grafana` to explore (README "Tracing test runs").
  `npm run trace:correlate` (`scripts/trace-correlate.mjs`, skill `trace-correlation`) joins
  a test attempt from `test-results/results.json` to its trace in Tempo, or, on Docker
  (OTel off), to the API log lines in its time window. Front-end timing, leaks and JS
  weight are the `devtools` skill (CDP scripts run through `npx playwright cli`).

## Reference files

What the shared kit's app-neutral skills measured or need on this suite:

- [`references/performance-baselines.md`](references/performance-baselines.md): boot-path,
  leak and JS-coverage baselines for the kit's `devtools` scripts.
- [`references/squash-tm.md`](references/squash-tm.md): this suite's Squash folder layout
  and local Squash TM stack (integration `squash-tm`).
- [`references/tracing.md`](references/tracing.md): Docker and minikube tracing setup for
  the `trace-correlation` integration.
