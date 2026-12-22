# Agentic testing documentation

This folder documents the operating model for the BJJ Platform's Playwright test
agents. It complements, rather than replaces, the existing guides:

- [`../agents.md`](../agents.md): how to run the eight specialist agents.
- [`../spec-guide.md`](../spec-guide.md): how behaviour is specified and mapped to tests.
- [`.claude/agent-handoff-contract.md`](../../.claude/agent-handoff-contract.md): canonical agent report format.
- [`.claude/state/agentic-testing-state.md`](../../.claude/state/agentic-testing-state.md): orchestrator-maintained workflow ledger.

## Recommended repository layout

```text
agentic-kit/                          # shared kit: submodule pinned to a release tag
└── plugins/pw-agentic-core/
    ├── agents/                       # the eight specialists
    ├── commands/cover-spec.md     # acceptance-coverage orchestrator
    ├── commands/resume-spec.md    # approved scenarios that have no test
    ├── commands/triage.md         # failed-run classification orchestrator
    ├── commands/audit.md          # mutation audit, outside cover-spec
    ├── commands/explore.md        # one exploratory session, outside cover-spec
    ├── hooks/scripts/*.mjs           # guardrail hooks
    └── skills/agentic-testing/       # policy, hand-off contract, templates

.claude/
├── settings.json                     # registers the kit's hook scripts
├── agent-handoff-contract.md  -> kit
├── agents/                    -> kit
├── commands/cover-spec.md  -> kit
├── commands/resume-spec.md -> kit
├── commands/triage.md      -> kit
├── commands/audit.md       -> kit
├── commands/explore.md     -> kit
├── rules/playwright-agent-policy.md -> kit
└── state/
    └── agentic-testing-state.md      # workflow ledger (paths.workflowLedger)

docs/
├── agents.md
├── spec-guide.md
└── agentic-testing/
    ├── README.md
    ├── hooks.md
    ├── handoffs.md
    └── troubleshooting.md
```

Keep hook scripts, agents and the canonical hand-off contract in the kit; `.claude/` links to them.
Keep explanatory documentation under `docs/`. Do not maintain a second, competing
copy of the contract in this documentation folder.

## Operating principles

1. **Approval before broad changes.** Planning proposes scenarios; the orchestrator
   obtains approval before generation.
2. **One planned scenario at a time.** This makes spec-to-test traceability reviewable.
3. **Evidence before completion.** A generated test is not a passing test.
4. **Correct ownership.** Test failures, application defects, specification conflicts
   and environment failures are routed to the appropriate owner.
5. **Human control over risky actions.** No autonomous commit/push, production test
   targeting, quarantine or weakening of assertions.
6. **Durable state.** The orchestrator records approvals, completed work, evidence
   and unresolved items in the workflow ledger.

## Reading order

Start with `docs/spec-guide.md` for the spec lifecycle, then `docs/agents.md` for
agent invocation and prerequisites. Read [hooks](hooks.md) and
[handoffs](handoffs.md) when installing or changing lifecycle controls.
