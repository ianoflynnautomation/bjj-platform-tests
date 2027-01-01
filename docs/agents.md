# Test agents

Six test agents explore the app, diagnose failures, and plan, write, repair and review this suite's tests. They come from the `playwright-agentic-kit` package, which `npm ci` installs. The conventions they follow are in [`AGENTS.md`](../AGENTS.md) and the [`suite-conventions`](../.agents/skills/suite-conventions/SKILL.md) skill.

| Agent                           | Use it to                                                                                 | Browser |
| ------------------------------- | ----------------------------------------------------------------------------------------- | ------- |
| `playwright-test-planner`       | Explore a feature and add scenarios to `specs/features/<feature>.md`                      | MCP     |
| `playwright-test-generator`     | Turn one planned UI scenario into a passing spec in the feature slice                     | MCP     |
| `playwright-test-investigator`  | Find why a test fails or is flaky, or what the UI specs would not notice; changes no test | CLI     |
| `playwright-exploratory-tester` | Chartered bug hunt; findings in `specs/exploration/` and a GitHub issue each              | CLI     |
| `playwright-api-tester`         | Write or heal `*.api.acceptance.spec.ts`                                                  | none    |
| `playwright-test-reviewer`      | Review test changes before you commit (read-only)                                         | none    |

**Models.** In Claude Code, agents whose output is judgement run on `opus`: the reviewer (a missed defect ships), the investigator (who is at fault, from noisy evidence) and the explorer (deciding what is suspicious). Agents that follow a tight procedure run on `sonnet`: planner, generator and API tester. To change one, change the `model:` line in the kit. Grok agents set `model: inherit`, so they use the session model. Pin a stronger model for the reviewer, investigator and explorer when you spawn them.

The usual flow is **planner → generator (UI) or api-tester (API) → reviewer**, which
`/cover-spec <feature>` runs for you. Run
`/triage` when a test fails, always or only sometimes. Run the
exploratory tester to find what the specs miss; its candidate scenarios go to the planner.
The whole loop is drawn in [docs/spec-guide.md](spec-guide.md#end-to-end).

## Before you start

1. **A running app.** The agents run tests and open a browser against it. Either:
   - Docker: the app's compose stack on `http://localhost:3000` (API on `:5003`), or
   - minikube: in the bjj-platform-deploy dev container, `kubectl port-forward -n bjj-platform-app service/bjj-frontend 8080:80`.

   Never point an agent at production. Staging only as an explicit task.

2. **The target in `.env`** (gitignored), so every agent run picks it up:

   ```sh
   # Docker
   APP_ENV=docker
   BASE_URL=http://localhost:3000
   API_URL=http://localhost:5003
   ACCEPT_INVALID_CERTS=true
   ```

   For minikube use `APP_ENV=local` and `http://127.0.0.1:8080` for both URLs. Check the
   rate limit first (`suite-environments` skill).

3. **Dependencies:** `npm ci` and `npx playwright install chromium`. Then start Claude Code and trust the folder:
   without both, the agents, the commands and the guardrail hooks are absent. `npx agentic-doctor` checks the set-up.

4. **Approve the MCP server once.** Start Claude Code from the repo root. It reads
   [`.mcp.json`](../.mcp.json) and asks whether to enable the `playwright-test` server;
   say yes. Check with `/mcp`: `playwright-test` should be connected. The planner and
   generator need it; the other four agents do not.

Quick check that everything is wired up:

```sh
PW_AGENT_SEED=true npx playwright test -c playwright.ui.config.ts --project=agent-seed
```

Two passing tests (`seed` and `explore`) mean the app is reachable, sign-in and feature flags work, and
the agents' browser will start in the right state.

## Running an agent

Ask for it in plain language and the session delegates to the matching agent, or name it. In Claude Code, `@`-mention it (type `@agent-` and pick one) or say "use the playwright-test-planner agent to …". `/agents` lists them. In Grok, ask the same way.

In Claude Code, kit names carry their plugin: `/pw-agentic-core:triage`, and `/pw-agentic-explore:explore` and its tester from the explore plugin. The examples below use those full names; the text uses the short ones. In Grok, the short names work.

Each agent works in its own context and reports back to the main conversation, which
then tells you what changed. Nothing is committed; review the working tree yourself.

## Grok

Each file in `.grok/agents/` is a harness adapter from the kit. It tells the agent to read the matching procedure in the kit and follow it. Tool names differ, so the adapter translates them:

| In the procedure                         | In Grok                                                                  |
| ---------------------------------------- | ------------------------------------------------------------------------ |
| Read, Grep, Glob, Bash                   | `read_file`, `grep`, `list_dir`, `run_terminal_command`                  |
| Edit, Write                              | `search_replace`, `write`                                                |
| `mcp__playwright-test__browser_snapshot` | `use_tool` with `playwright-test__browser_snapshot`, after `search_tool` |

The planner and generator need `playwright-test` connected in the parent session. They inherit that server and no other. Do not call `planner_submit_plan`, `planner_save_plan` or `generator_write_test`. The living spec is the plan. The generator writes the test into the feature slice from the rehearsal.

The investigator and the explorer drive `npx playwright cli` from the repo root. They do not use the MCP server.

The kit's plugins load in Grok from `.grok/plugins/`, enabled in `.grok/config.toml`, when the folder is trusted (`/hooks-trust`). `grok inspect` lists them. The hook scripts accept both harnesses' tool names. A reviewer cannot edit. A planner write outside `specs/` is denied. The generator writes only under the feature tests and `src/ui`. The API tester writes only under the feature tests and `src/api`. The investigator writes only a mutation audit's report. No agent can change or approve an approved `####` block.

### Plan coverage

```text
@agent-pw-agentic-core:playwright-test-planner plan coverage for the Stores page
```

It reads the existing spec file and tests, explores the page in a browser, and adds
`####` blocks under `## Planned` for T6 acceptance only. A rule below T6 is a
recommendation under `## Rejected` for `bjj-platform`, not a block. It gives each block an id and approves
nothing. The generator cannot edit the spec. The block
shape is `specs/templates/feature-spec.md`. It edits nothing outside `specs/`. Read
the plan before generating: delete scenarios you don't want.

### Resume approved scenarios

```text
/pw-agentic-core:resume-spec gym
```

Use this when `## Planned` already has the scenarios and some are approved but have no test (`npm run agentic -- status gym`). It does not explore and it does not add blocks. "Continue" implements every approved block. A proposed block, or one edited since its approval, waits until you name it. `/cover-spec` records the approval in `specs/approvals/` when you accept a scenario there.

### Generate a UI test

```text
@agent-pw-agentic-core:playwright-test-generator implement "visitor should see only stores from the chosen county when filtering by county" from specs/features/stores.md
```

Give it **one** scenario title from the spec file. It rehearses every step in the
browser, puts locators on the page object, writes the test into
`tests/features/<feature>/<feature>.ui.acceptance.spec.ts`, and runs it until it passes
five times in a row. If the app disagrees with the spec it stops and reports instead.

### Write or fix API tests

```text
@agent-pw-agentic-core:playwright-api-tester add API tests for the stores county filter
@agent-pw-agentic-core:playwright-api-tester the competitions API spec fails with a schema error
```

No browser. A response that doesn't match the OpenAPI contract is reported as a
contract finding; it never loosens the generated schema.

### Triage a failed run

```text
/pw-agentic-core:triage
/pw-agentic-core:triage test-results/results.json
/pw-agentic-core:triage tests/features/competitions/competitions-featured.ui.acceptance.spec.ts:33
```

`/triage` reads the last `test-results/results.json`, or the report, spec, or title you pass. It does not run the suite. It classifies each failure before any repair. With `trace-correlation` enabled it runs `npm run trace:correlate` first. An application defect stays in the report: the command starts no repair and does not edit the test. After you name a test defect or an intermittent failure, the investigator confirms the cause and the writer that owns the file repairs it.

### Verify a fix from the app repository

```text
/verify-fix
/verify-fix 429
```

`/verify-fix` takes one `bjj-platform` issue labelled `agent:verifying`, the oldest when you give no number. It checks that the running local app has the fix, runs the issue's scenarios five times, and shows you a verdict and a draft comment. It posts the comment, or changes the label, only after you approve. It never edits a test. A check with no test is reported as a gap for `/resume-spec` or `/cover-spec`.

### Audit one feature

```text
/pw-agentic-core:audit gym
```

`/audit` gives the investigator the `mutation-audit` skill for that feature and stops. It does not edit the spec or the tests. A gap at T6 is a candidate title. It enters `specs/features/` only after you accept it in `/cover-spec`. The report is `specs/mutation/<date>-<feature>.md`.

### Explore

```text
/pw-agentic-explore:explore
/pw-agentic-explore:explore gym
/pw-agentic-explore:explore a member checks in on a phone with the network dropping
```

`/explore` runs one chartered session. With no argument the tester picks the highest-risk unexplored area. A feature slug charters that feature. A longer argument is the charter. The report stays in `specs/exploration/`. Candidate scenarios are not added to the feature spec here.

### Find out why a test fails, then repair it

```text
@agent-pw-agentic-core:playwright-test-investigator tests/features/competitions/competitions-featured.ui.acceptance.spec.ts:33 fails on chromium-desktop
@agent-pw-agentic-core:playwright-test-investigator the competitions load-error test is flaky on webkit
```

Point it at the test (file and line, or title), the project, and any evidence you have
(error text, `test-results/**/error-context.md`, a CI run). It measures the failure with
`npm run agentic -- measure`, debugs the paused page with `npx playwright cli`, and returns a
class, the cause and the repair to make. It cannot edit a test. If the app is wrong, it drafts the
issue.

Then give its diagnosis to the writer that owns the file:

```text
@agent-pw-agentic-core:playwright-test-generator repair it from this diagnosis: <paste the diagnosis>
```

The writer keeps the assertion and its expected value, and measures again under the same load. Use
`playwright-api-tester` for an API test. `/triage` runs both steps for you. Adding `@quarantine`
stays your decision.

You can run the two measurements yourself:

```sh
npm run agentic -- classify                                  # group the last run's failures
npm run agentic -- measure competitions UI-14 --repeat 20    # failure rate of one test
```

### Hunt for bugs (exploratory)

```text
@agent-pw-agentic-explore:playwright-exploratory-tester explore the basket and checkout with back/forward and refresh to discover state-sync bugs
@agent-pw-agentic-explore:playwright-exploratory-tester bug-hunt the Shop page at 360px
@agent-pw-agentic-explore:playwright-exploratory-tester run a session            # it picks the top unexplored risk
```

Give it a charter (_explore target with technique to discover information_), or let it
choose one from the risk catalogue in
the `exploratory-testing` skill. It starts from
`tests/agents/explore.spec.ts` (signed in, flags pinned on, then paused with no timeout),
drives the page with `npx playwright cli` for a fixed budget (default 60 actions), and
after every state runs the oracle probe
(`scripts/oracles.js` in that skill: axe,
overflow, leaked `undefined`/`NaN`, broken images, dead links, failed/slow/repeated API
calls, list total vs cards) plus `console error`. A suspicion becomes a finding only after
two reproductions from a fresh load. The report lands in
`specs/exploration/<date>-<charter>.md` with severity-ranked findings, product questions
and **candidate scenarios**. Each finding is also one issue on
`ianoflynnautomation/bjj-platform` (`fix: …`, label `type/fix`); an open issue for the same
defect gets a comment instead. Hand the candidate scenarios to the planner. The report
is the only file it writes.

You can run the probe yourself in any CLI session:

```sh
npx playwright cli -s=<session> --raw run-code --filename=node_modules/playwright-agentic-kit/plugins/pw-agentic-explore/skills/exploratory-testing/scripts/oracles.js
```

### Audit test strength (mutation)

```text
@agent-pw-agentic-core:playwright-test-investigator mutation audit the competitions specs
```

It runs `npm run mutation:audit -- --feature <f>`. That command takes a green baseline,
then reruns the feature's UI spec once per mutant: a real list response corrupted one way
in the browser (rows dropped, duplicated or reversed, total off by one, a field rotated
between items or mangled). A mutant that every test survives is behaviour nobody guards.
The agent looks at the rendered card to classify each survivor: **gap** (shown but not
asserted, with the exact reader or mapper change), **owned by API**, **equivalent**
(never shown) or **out of contract**. It then writes `specs/mutation/<date>-<feature>.md`.
It changes no tests. An audit of one feature takes a few minutes on Docker (the retired Events audit, 52 mutants, took about 4).

Run the audit yourself and view a mutant live:

```sh
APP_ENV=docker npm run mutation:audit -- --feature competitions --only 'rotate'
PW_MUTANT=competition:mangle:venue.address npx playwright test -c playwright.ui.config.ts tests/features/competitions --project=chromium-desktop
```

### Review before committing

```text
@agent-pw-agentic-core:playwright-test-reviewer review my changes
@agent-pw-agentic-core:playwright-test-reviewer review tests/features/competitions
```

Read-only. It reviews the uncommitted diff by default and returns findings ranked by
severity, each with `file:line`, a concrete failure scenario, and a short fix.

## Watching the browser

The MCP server runs headless. To watch the planner or generator drive the page, remove
`"--headless"` from the `args` in `.mcp.json` locally (don't commit it) and restart
Claude Code. The investigator's CLI session can be watched with `npx playwright cli show`.

## In CI

The [`playwright-fix`](../.github/workflows-aw/playwright-fix.md) agentic workflow runs
a repair on GitHub (its prompt still names the agents from before kit 3.0; update and compile it before you turn it on). It starts the app's Docker stack on the
runner, re-runs only the failing tests, and opens a `fix(test):` pull request or, for
an app defect it reproduced, an issue on `ianoflynnautomation/bjj-platform`. A second run
comments on that issue. Evidence without a reproduction stays in the run output.

```sh
gh workflow run playwright-fix.lock.yml \
  -f run_id=<failed bjj-platform run id> \
  -f artifact_name=<artifact with results.json> \
  -f reproduce=true -f app_ref=main
```

`reproduce=false` skips the stack (several minutes of build) and heals from the evidence
alone. The workflow needs the `ANTHROPIC_API_KEY` repository secret; see
[`.github/workflows-aw/README.md`](../.github/workflows-aw/README.md).

## How the browser agents start

The planner and generator call `planner_setup_page` / `generator_setup_page` with the
seed test [`tests/agents/seed.spec.ts`](../tests/agents/seed.spec.ts) in project
`agent-seed`. It runs through the suite's fixtures, so the agent's page is signed in,
has feature flags pinned on, and has the app shell mounted. The project only exists
when `PW_AGENT_SEED` is set, which `.mcp.json` does for the server, so normal and CI
runs never include it.

The exploratory tester runs `tests/agents/explore.spec.ts` (same project) with
`--debug=cli`, resumes once, and works on the page parked at its `page.pause()`.
`PW_EXPLORE_PATH` chooses the first route.

The investigator gets the same state another way: it runs the failing test itself with
`--debug=cli`, so the paused page comes from that test's own fixtures.

## Guardrail hooks

The kit's core plugin registers these hooks itself (`hooks/hooks.json` in the plugin). This guide
describes their intended roles.

| Hook                      | Event          | Responsibility                                                                                      |
| ------------------------- | -------------- | --------------------------------------------------------------------------------------------------- |
| `pre-tool-guard.mjs`      | `PreToolUse`   | Applies shared command, search and browser safety checks, and the named-agent scope policies.       |
| `guard-edit.mjs`          | `PreToolUse`   | Blocks edits to protected and generated paths, `.env` files and run output.                         |
| `format-after-write.mjs`  | `PostToolUse`  | Runs Prettier on successfully changed supported files.                                              |
| `subagent-stop.mjs`       | `SubagentStop` | Checks that the specialist agents return the required handoff sections and status/evidence markers. |
| `precompact-workflow.mjs` | `PreCompact`   | Adds workflow-preservation guidance and the current ledger to compaction context when available.    |

The shared handoff format is `references/handoff-contract.md` in the kit's `agentic-testing` skill. The
orchestrator maintains `.agentic/state.md`; the
[agentic-testing guide](agentic-testing/README.md) explains the workflow and file
locations.

These hooks are guardrails, not a security sandbox. The handoff hook validates
structure, not truth: the orchestrator must independently check files, commands,
reports and test results. The compaction hook cannot reconstruct state
that the orchestrator has not written to the ledger.

Grok runs the same hooks from the plugin when the folder is trusted (`grok inspect` lists them). Do
not copy them into `.claude/settings.json` or `.grok/hooks`: both copies would run. The scripts accept
Claude tool names and Grok's (`search_replace`, `write`, `read_file`, `run_terminal_command`), and they
read `subagentType` as well as `agent_type`.
Shell commands that write files may also bypass edit-tool protections. Use native
permission rules and dev-container/OS isolation for stronger boundaries. To
quarantine a test, obtain human approval and make the change explicitly.

## Troubleshooting

| Symptom                                                            | Fix                                                                                                                                                                                                            |
| ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The kit's agents or commands are missing                           | Run `npm ci`, start Claude Code from the repo root, trust the folder, then start a new session. `npx agentic-doctor` names a missing plugin                                                                    |
| Planner or generator says it has no `mcp__playwright-test__` tools | The server isn't connected. In Claude Code run `/mcp` and enable `playwright-test`. In Grok the parent session must already have it; the agent calls `playwright-test__*` through `search_tool` and `use_tool` |
| Seed test fails or the page is empty                               | App not reachable or `.env` points at the wrong URL. `curl -I $BASE_URL` and run the seed check above                                                                                                          |
| Every page shows "This site is unavailable" (`/unavailable`)       | The feature-flag fetch is being rate limited (429). Raise or disable the limit (`suite-environments` skill)                                                                                                    |
| `project "agent-seed" not found`                                   | `PW_AGENT_SEED` isn't set. Only the MCP server sets it; set it yourself for manual seed runs                                                                                                                   |
| Investigator CLI: `The browser 'default' is not open`              | After `attach`, every command needs the session: `npx playwright cli -s=tw-XXXX …`                                                                                                                             |
| Investigator CLI: `pause-at` runs straight to the end              | That line has no Playwright call (a `test.step` or page-object call). Pause on the `click`/`expect` line inside `src/ui/pages/**`                                                                              |
| A browser is left open after an agent stops                        | `npx playwright cli list`, then `npx playwright cli close-all`; stop any background `npx playwright test --debug=cli`                                                                                          |
| Agent output mentions `specs/*.plan.md` or `tests/seed.spec.ts`    | It's following the bundled playwright-cli skill instead of its own file. Remind it that its own procedure and AGENTS.md win; the plan lives in `specs/features/`                                               |

## Diagnostics the agents share

Two skills give the investigator and the explorer evidence beyond the DOM:

- **`trace-correlation`**: `npm run trace:correlate` lists each failed attempt from
  `test-results/results.json` with its trace id. From Tempo it adds the attempt's spans
  (errors, slowest calls, Mongo queries). On Docker, where OTel is off, it adds the
  API log lines in the attempt's time window. A backend 5xx or 429 there makes a failure
  an app or environment finding.
- **`devtools`**: CDP scripts for any CLI session. `boot-profile.js` measures the
  document → flags → route chunk → list API chain on desktop and slow 4G, with Web
  Vitals and budgets. `leak-check.js` walks the nav for 5 rounds and samples heap,
  nodes and listeners. `js-coverage.js` shows the unused JS per file.

```sh
npx playwright cli -s=<session> --raw run-code --filename=node_modules/playwright-agentic-kit/plugins/pw-agentic-core/skills/devtools/scripts/boot-profile.js
npm run trace:correlate -- --test 'ordered by name' --all
```

## Updating the agents

Install the new release tag, read its changelog, and start a new session:

```sh
npm install --save-dev "github:ianoflynnautomation/playwright-agentic-kit#<tag>"
npx agentic-doctor
```

Change an agent, a command or a hook in the kit's own repository, never under `node_modules/`. To try
an unreleased kit in Claude Code, start it with `claude --plugin-dir <kit>/plugins/pw-agentic-core`.
Keep this page and the table in AGENTS.md in step with the release.
