# Hook architecture

The hooks are deliberately small lifecycle controls. They should enforce boundaries
and preserve diagnostics, not attempt to perform the agents' testing work.

## Hook inventory

| Script                      | Event                | Intended behaviour                                                            |
| --------------------------- | -------------------- | ----------------------------------------------------------------------------- |
| `pre-tool-guard.mjs`        | `PreToolUse`         | Shared command guards plus named-agent scope restrictions.                    |
| `guard-edit.mjs`            | `PreToolUse`         | Protects sensitive/generated paths and blocks selected prohibited edits.      |
| `format-after-write.mjs`    | `PostToolUse`        | Formats successfully changed supported files with Prettier.                   |
| `subagent-stop.mjs`         | `SubagentStop`       | Requires a structured handoff from the eight named specialists.               |
| `post-tool-use-failure.mjs` | `PostToolUseFailure` | Writes a redacted JSONL diagnostic and gives the model triage guidance.       |
| `precompact-workflow.mjs`   | `PreCompact`         | Preserves the current ledger and workflow instructions in compaction context. |

## Event responsibilities

- **Before a tool call:** block disallowed operations and out-of-scope edits.
- **After a successful edit:** format the changed file. Keep lint, typecheck and test
  execution as explicit workflow/CI checks rather than running the entire suite after
  every write.
- **When a subagent stops:** validate that its report is structurally complete.
- **When a tool fails:** preserve useful, redacted context; do not blindly retry.
- **Before compaction:** include the durable ledger so the active workflow can continue.

## Installation checklist

1. Copy the six `.mjs` scripts into `.claude/hooks/`.
2. Merge the registrations from `settings-combined.example.json` or the relevant
   extension fragment into `.claude/settings.json`; preserve existing permissions,
   environment and unrelated hooks.
3. Copy `agent-handoff-contract.md` to `.claude/agent-handoff-contract.md`.
4. Copy `templates/agentic-testing-state.md` to
   `.claude/state/agentic-testing-state.md`.
5. Add `.claude/logs/` to `.gitignore`.
6. Add the handoff instruction to all eight agent definitions and the ledger
   maintenance instruction to the orchestrator command.
7. Run `node --check` on each script, then exercise the fixtures described in the
   hook pack README. Finally, validate actual behaviour in the target Claude Code
   version and project.

## Important limitations

- These are Claude Code lifecycle hooks. Other agent harnesses need their own
  integration; do not assume `.claude/settings.json` is portable.
- Tool matchers must match the tool names exposed by the installed Claude Code
  version and enabled tools.
- The shell scope parser is not a security boundary. Shell syntax, aliases, wrappers
  and nested commands can defeat simplistic parsing.
- Path checks reduce accidental edits but do not replace OS/container permissions.
- Handoff validation checks shape and markers, not the truth of test results.
- Failure-log redaction is best-effort. Never pass secrets in commands or error text.
- PreCompact can preserve only state that the orchestrator has already written.

Use Claude Code permission rules and dev-container/OS isolation for actual security
boundaries. Keep verification commands explicit in the orchestrator and CI.
