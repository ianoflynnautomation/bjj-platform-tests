# Agent handoffs and workflow state

## Canonical contract

The canonical format lives at `node_modules/playwright-agentic-kit/plugins/pw-agentic-core/skills/agentic-testing/references/handoff-contract.md`. All six
specialist agents should finish with these sections:

1. Status
2. Task
3. Scope
4. Findings
5. Changed files
6. Verification
7. Outstanding issues
8. Recommended next action

The contract allows `COMPLETED`, `PARTIAL`, `BLOCKED` and `FAILED`. A blocked agent
must not manufacture success to satisfy the orchestrator.

## Evidence rules

Use explicit verification markers:

- `[PASS]` only when the named command actually ran and passed.
- `[FAIL]` when the command ran and failed; include a concise result and artifact path.
- `[NOT RUN]` when verification was not attempted; explain why.
- `[BLOCKED]` when a dependency or approval prevented verification.

State whether a test was generated, reviewed, or executed. These are different outcomes.
For repeatability checks, include the exact repeat count and pass/fail distribution.
Link findings to a spec scenario, requirement, source line, assertion, report, trace or
reproducible observed behaviour.

## Orchestrator responsibilities

The orchestrator—not the specialist—owns the overall workflow:

- Maintain the current feature, stage and approved scenario blocks.
- Obtain user approval before generation where the workflow requires it.
- Run specialists sequentially when their changes or findings depend on one another.
- Verify changed paths and reported commands rather than trusting status labels.
- Send a failing or flaky test to the investigator first. Give its diagnosis to the generator (UI) or the API tester (API) only when the test is at fault.
- Stop and seek a decision when evidence points to an application defect or spec conflict.
- Require explicit approval before quarantine, assertion weakening, commits or pushes.
- Update `.agentic/state.md` after each handoff and approval.

## Durable state ledger

The ledger should record at least:

- Feature slug and current workflow stage.
- Preconditions and environment used.
- Planned blocks and approval state.
- Agent invoked, task, status and changed files.
- Verification commands, results and artifact paths.
- Defects, spec contradictions, blockers and unresolved risks.
- Next action and any required user decision.

Do not store credentials, tokens, full environment values or personal data in the ledger.
The PreCompact hook can include this file in compaction context, but it cannot recreate
missing decisions or evidence from an incomplete ledger.
