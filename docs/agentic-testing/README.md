# Agentic testing documentation

This folder documents the operating model for the BJJ Platform's Playwright test
agents. It complements, rather than replaces, the existing guides:

- [`../agents.md`](../agents.md): how to run the specialist agents.
- [`../spec-guide.md`](../spec-guide.md): how behaviour is specified and mapped to tests.
- `references/handoff-contract.md` in the kit's `agentic-testing` skill: canonical agent report format.
- `.agentic/state.md` (local, gitignored): orchestrator-maintained workflow ledger.

## Recommended repository layout

```text
node_modules/playwright-agentic-kit/  # shared kit: dev dependency pinned to a release tag
└── plugins/pw-agentic-core/
    ├── agents/                       # the five core specialists
    ├── commands/cover-spec.md     # acceptance-coverage orchestrator
    ├── commands/resume-spec.md    # approved scenarios that have no test
    ├── commands/triage.md         # failed-run classification orchestrator
    ├── commands/audit.md          # mutation audit, outside cover-spec
    ├── hooks/scripts/*.mjs           # guardrail hooks
    └── skills/agentic-testing/       # policy, hand-off contract, templates
                                      # plugins/pw-agentic-explore: /explore, its agent and skill

.claude/
├── settings.json                     # turns the kit's plugins on; permission denials
├── commands/                         # this repository's own commands
└── skills -> .agents/skills          # this repository's own skills

.grok/
├── config.toml                       # turns the same plugins on for Grok
├── plugins/ -> kit
└── agents   -> kit

.agentic/
└── state.md                          # workflow ledger (paths.workflowLedger), gitignored

docs/
├── agents.md
├── spec-guide.md
└── agentic-testing/
    ├── README.md
    ├── hooks.md
    ├── handoffs.md
    └── troubleshooting.md
```

Keep hook scripts, agents and the canonical hand-off contract in the kit.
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
