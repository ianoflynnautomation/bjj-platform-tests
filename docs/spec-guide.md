# Spec guide for new joiners

How acceptance behaviour is specified, turned into tests, and kept honest in this
suite. Read this once; after that the templates and `npm run spec:check` carry you.

## What "spec-driven" means here

1. **The spec comes first.** Behaviour a visitor can observe is written down in
   `specs/features/<feature>.md` before (or with) the Playwright test. Product
   internals are not here; they live in `bjjeire-java/specs/`.
2. **The spec is the index of the tests.** Each scenario has a permanent id and a title
   (`UI-14 · title`). The title is the test title, character for character. If they differ, `npm run spec:check`
   fails, locally (lint-staged) and in CI.
3. **Agents read and write the same file.** The planner adds a `####` block. The
   generator or API tester adds the test, and cannot edit the spec. The
   reviewer checks the diff against the block. The investigator reads the block before
   deciding whether the app or the test is wrong. Writing a good spec block is the
   highest-leverage thing you can do for them.

## End to end

`/cover-spec <feature>` runs the middle: plan, then one scenario at a time,
then review. Nothing is implemented until you approve it, and an edit to an approved
scenario ends its approval.

```mermaid
flowchart TD
  ac["GitLab requirement issue"]
  explore["Exploration report, still a candidate"]
  gap["Mutation gap"]
  planner["Planner, or you"]

  ac --> planner
  explore --> planner
  gap --> planner

  planner --> kind{"What is it?"}
  kind -->|open question| held["Held. Name the question and stop."]
  kind -->|below T6| rejected["Rejected. Recommend the tier in the app repo."]
  kind -->|behaviour to prove| block["Planned block with an id"]

  block --> approve["You approve it: a hash in specs/approvals"]
  approve --> author["Generator, API tester, or you"]
  author --> red["Red run: break the assertion, or set PW_MUTANT"]
  red --> named{"The failure names this scenario?"}
  named -->|no| weak["Stop. The test does not prove the block."]
  named -->|yes| match{"The app matches the block?"}
  match -->|no| finding["Finding. Leave the test red."]
  match -->|yes| green["Restore, spec:check, then pass five times"]

  green --> listed["The block stays as the spec of the test."]
  listed --> reviewer["Reviewer, in a fresh context"]
  reviewer -->|send it back| author
  reviewer -->|accepted| living["Living scenario"]

  living --> gate["lint-staged and CI run spec:check"]
  gate --> pr["Pull request: spec-review comments"]

  living -->|fails every time| investigator["Investigator"]
  living -->|fails sometimes| investigator
  investigator -->|test is wrong| author
  investigator -->|app is wrong| finding

  living --> audit["Mutation audit"]
  audit -->|new scenario| planner
  audit -->|missing assertion| author
```

Held and Rejected are how a proposal stops. The block stays after the test exists, so the investigator and the reviewer can read it.

A red run that still passes means the test does not prove the block. When the app disagrees with the block, the test stays red and the difference is a finding. `spec:check` runs again in the green step, before review.

Agents do not commit. A `playwright-fix` dispatch is the same diagnosis and repair, later, from CI evidence, and it may repair a test only. Scenarios that predate a block are grandfathered. New ones get a block first.

## The map

| Path                              | What it is                                                                       |
| --------------------------------- | -------------------------------------------------------------------------------- |
| `specs/features/<feature>.md`     | The living spec: scenarios, constraints, planned blocks                          |
| `specs/approvals/`                | Which scenarios are approved, as hashes. Written by `npm run agentic -- approve` |
| `specs/templates/`                | Templates to copy. The filled block is in `templates/README.md`                  |
| `specs/exploration/`              | Dated exploratory session reports (evidence, not the spec)                       |
| `specs/mutation/`                 | Dated mutation audits: which wrong data the tests miss                           |
| GitLab `bjjeire/requirements`     | Requirement issues (`#142`) and epics (`&<n>`). CI stays on GitHub.              |
| `.specify/memory/constitution.md` | The principles; short, read it                                                   |
| `scripts/spec-check.mjs`          | The drift check behind `npm run spec:check`                                      |

## Anatomy of a feature spec

The section order is the template: header, overview, `## Coverage`, `## Scenarios`,
`## Constraints`, `## Planned`, then Held, Rejected and Findings. A planned block
has `Covers`, `Oracle`, `Steps`, `Expected results`, `Why` and one `Test design`
line. The filled example is in [`specs/templates/README.md`](../specs/templates/README.md).

The `**Slice**:` line is what `spec:check` uses to find the tests: the first backticked
`tests/...` path. Every `*.spec.ts` under `tests/` must be claimed by one spec. A new
feature may land with Planned blocks only and no `*.spec.ts` yet. `spec:check` allows
that. A line under `## Scenarios` is optional for a scenario that has a block.

## Before you add a scenario

Name what you are assuming before you write the block. The ones that change the
scenario are the browser project, the seeded record, the GitLab issue, and whether
the app repo already owns the rule. A guess goes in `## Held` with the question, and
you stop.

A vague request is not a scenario yet. "Make search better" becomes one requirement
issue, one oracle, and one Then: the visitor searches for part of a seeded name and
only that record is listed. If you cannot name what the visitor would notice, there
is nothing to plan.

Skip a new block when the spec already says the thing:

- A typo in a step title is an edit to that line.
- A behaviour that is already a scenario needs no second block.
- A rule the Coverage table marks `App repo`, or that sits below T6, is not re-proved here. Recommend the tier and the test to add in `bjj-platform` (the pyramid rule in the `suite-conventions` skill). `/cover-spec` stops on that recommendation and does not generate a Playwright test.

| Temptation                                                           | What to do                                                                                     |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| "The app already does this, so I'll copy it and fix the spec later." | The block is the requirement. If the app disagrees, the test stays red and you file a finding. |
| "This is too small to specify."                                      | A two-line block is enough: one When, one Then.                                                |
| "I'll change the oracle so the test passes."                         | That ends the approval and CI fails. Approve it again only if the requirement changed.         |

## Adding a scenario by hand

1. Open the feature spec. Check `## Rejected` and `## Held` so you do not re-propose
   something already decided.
2. Find the requirement issue in the GitLab project named on the spec's
   **Requirements** line. Cite that issue's id (`#142`). If none fits, write
   `Covers: none` and name the risk or the exploration finding.
3. Write the `####` block under `## Planned` in the template shape: the next free id
   (one more than the highest `UI-` or `API-` number in the file, withdrawn ones included), `Covers`, `Oracle`,
   `Steps`, `Expected results`, one-sentence `Why`, and `Test design`.
4. Write the test with the same title and the same step wording. Watch it fail first
   (against missing behaviour, a mutant with `PW_MUTANT=…`, or a deliberately broken
   assertion), then make it pass, then run it with `--repeat-each=5`.
5. Approve the scenario: `npm run agentic -- approve <feature> <id>`. Commit the changed file in
   `specs/approvals/` with the test.
6. Run `npm run spec:check`, then ask `@agent-playwright-test-reviewer` to review the diff.

Or let the agents do steps 3 to 6: `/cover-spec <feature>` runs planner, generator or
API tester, and reviewer. You still read the plan before the generator runs.

## Writing a good block

Follow [`specs/templates/README.md`](../specs/templates/README.md). Two details that
are easy to get wrong while typing:

- A data-driven test writes `${label}` in code and `<label>` in the spec, one
  placeholder per `${}`: `client should get a bad request for <param> "<value>"`.
- Snapshot and a11y tests name the component
  (`Gyms map popup should keep its accessible structure`). Every other title is
  `<actor> should <outcome> [when <context>]`.

## Keeping it honest

- **Rename a test, rename the title**, in the same commit. `spec:check` blocks the
  commit otherwise. If the test was `@squash`, the Squash skill explains how to keep
  its case history.
- **Delete a test, delete its title.** Move it to `## Rejected` with the reason if the
  behaviour is now owned elsewhere.
- **A bug is a finding, not a scenario.** Link it from `## Findings` with a status.
  Never loosen an assertion to go green; if the test is right and the app is wrong,
  the test stays red and the finding goes to the app repo.
- **Quarantine is a human decision.** Agents and hooks refuse to add `@quarantine`.
- **Measure the suite** now and then: `npm run mutation:audit -- --feature <f>` and
  the `/audit` report tell you which card fields nobody asserts.

## Agent execution and evidence

Specialist agents use the shared contract in
`node_modules/playwright-agentic-kit/plugins/pw-agentic-core/skills/agentic-testing/references/handoff-contract.md` when
reporting work. A handoff records the task and scope, concrete findings, changed
files, verification evidence, outstanding issues and recommended next action.

A status such as `COMPLETED` is not proof that a test passed. Verification must name
the command that actually ran and its result. Use `[NOT RUN]` when a check was not
executed, and distinguish a generated or reviewed test from an executed test.
Include repeat-run counts and report/trace locations when relevant.

The orchestrator owns sequencing and approval gates. It should check the reported
files and evidence, resolve application/specification disagreements, and update
`.agentic/state.md` after agent handoffs and user decisions.
The `SubagentStop` hook checks report structure only; it cannot prove that a command
ran or that a claim is accurate.

## Reading the evidence folders

- `specs/exploration/<date>-<charter>.md`: a chartered bug hunt. Findings are
  reproduced twice from a fresh load; candidate scenarios at the end are proposals
  until the planner accepts them into the feature spec.
- `specs/mutation/<date>-<feature>.md`: each surviving mutant is a gap, owned by the
  API, equivalent (never shown) or out of contract. "Tests that do not prove their
  title" is the section to read first.

## Commands

```sh
npm run spec:check                      # every spec against its slice
npm run spec:check -- --feature competitions    # one feature
/pw-agentic-core:cover-spec competitions   # plan → generate → review with the agents
npm run mutation:audit -- --feature competitions
```

Related: [`AGENTS.md`](../AGENTS.md) (conventions), [`docs/agents.md`](agents.md)
(running the agents), [`specs/templates/README.md`](../specs/templates/README.md)
(scenario lifecycle), the `suite-conventions`, `test-design` and `playwright-bdd` skills.

## How this maps to Playwright's test agents

The planner and generator started from Playwright's own agents
(`npx playwright init-agents --loop=claude`; see
[playwright.dev/docs/test-agents](https://playwright.dev/docs/test-agents)). The plan
shape is theirs; the wording and the guardrails are this suite's.

| Playwright recommends                                                             | Here                                                                                                                       |
| --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| A Markdown plan per area with an application overview                             | The living spec `specs/features/<feature>.md`; the overview is the paragraph under the header                              |
| Per scenario: **Seed**, numbered **Steps**, bulleted **Expected Results**         | Per `####` block: `Seed:` (default `tests/agents/seed.spec.ts`), `Steps:` (Given/When/And), `Expected results:` (Then/And) |
| A seed test that runs the project's fixtures so agents start in the right state   | `tests/agents/seed.spec.ts` on project `agent-seed`: signed in, flags pinned on, shell mounted                             |
| Generated tests begin with `// spec:` and `// seed:` comments                     | Every `*.spec.ts` starts with them; `npm run spec:check` fails if the `// spec:` line names the wrong spec                 |
| One comment per plan step, one `expect` per expected result                       | One `test.step` per step and per expected result, with one assertion in that step                                          |
| Imperative steps ("click the input, type, press Enter")                           | Declarative steps ("the visitor searches for a gym"): a product owner reads them, and Squash publishes them                |
| Role and text locators                                                            | The same, scoped to a section or card, held by the page object (the `selectors` skill)                                     |
| Playwright's own healer agent may skip a test it believes is broken functionality | Never. The investigator reports an app bug and leaves the test red; quarantine is a human decision                         |
| Regenerate the agent definitions whenever Playwright is updated                   | Compare, do not overwrite: `docs/agents.md`, "Updating the agents"                                                         |

The two deliberate deviations are the declarative wording and the no-skip rule. Both
exist so that a spec stays readable by someone who never opens the code, and so that a
green run never hides a broken product.
