# Hook architecture

The hooks are deliberately small lifecycle controls. They should enforce boundaries
and preserve diagnostics, not attempt to perform the agents' testing work.

## Hook inventory

| Script                    | Event          | Intended behaviour                                                            |
| ------------------------- | -------------- | ----------------------------------------------------------------------------- |
| `pre-tool-guard.mjs`      | `PreToolUse`   | Shared command guards plus named-agent scope restrictions.                    |
| `guard-edit.mjs`          | `PreToolUse`   | Protects sensitive/generated paths and blocks selected prohibited edits.      |
| `format-after-write.mjs`  | `PostToolUse`  | Formats successfully changed supported files with Prettier.                   |
| `subagent-stop.mjs`       | `SubagentStop` | Requires a structured handoff from the named specialists.                     |
| `precompact-workflow.mjs` | `PreCompact`   | Preserves the current ledger and workflow instructions in compaction context. |

## Event responsibilities

- **Before a tool call:** block disallowed operations and out-of-scope edits.
- **After a successful edit:** format the changed file. Keep lint, typecheck and test
  execution as explicit workflow/CI checks rather than running the entire suite after
  every write.
- **When a subagent stops:** validate that its report is structurally complete.
- **When a tool fails:** preserve useful, redacted context; do not blindly retry.
- **Before compaction:** include the durable ledger so the active workflow can continue.

## Installation checklist

The scripts live in the shared kit, in
`node_modules/playwright-agentic-kit/plugins/pw-agentic-core/hooks/scripts/`.

- **The plugin registers them** in its `hooks/hooks.json`. This repository turns the plugin on in
  `.claude/settings.json` (Claude Code) and `.grok/config.toml` (Grok). Do not register the scripts
  again in either place.
- **They need two things:** `npm ci`, and a folder the user has trusted. Otherwise no hook runs, and no
  message says so. `npx agentic-doctor` fails when a plugin's folder is missing. The `permissions.deny`
  rules in `.claude/settings.json` apply in either case.
- **To change a hook,** change it in the kit repository, run `npm test` there (hook
  decisions for sample repositories), validate the behaviour in the target Claude Code
  version, release a tag, then update the dependency here.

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
