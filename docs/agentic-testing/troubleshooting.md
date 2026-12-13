# Agentic testing troubleshooting

| Symptom                                               | Likely area             | First checks                                                                                                                         |
| ----------------------------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Planner or generator has no Playwright MCP tools      | MCP connection          | In Claude Code, inspect `/mcp`; confirm the `playwright-test` server is enabled in the parent session.                               |
| Seed test fails or page is empty                      | App/environment         | Confirm `.env` target URLs, app reachability and seed prerequisites. Never use production.                                           |
| Pages show `/unavailable` or fail during flag loading | Feature-flag rate limit | Check the configured limit and environment guidance in `suite-environments`.                                                         |
| `agent-seed` project is not found                     | Test configuration      | Set `PW_AGENT_SEED` for manual seed runs; the MCP server may set it in its own context.                                              |
| Healer CLI says browser `default` is not open         | CLI session             | Attach to the browser and pass the returned session identifier to subsequent CLI commands.                                           |
| `pause-at` does not pause where expected              | Debug location          | Put the pause on a concrete Playwright interaction/assertion inside the relevant page object or test.                                |
| Browser remains open after an agent stops             | Browser lifecycle       | List active CLI sessions, close stale sessions and stop leftover debug test processes.                                               |
| Handoff is rejected by `SubagentStop`                 | Contract mismatch       | Check all required headings, allowed status and explicit verification markers.                                                       |
| Failure diagnostics are missing                       | Hook registration/path  | Confirm `PostToolUseFailure` is registered, the script path is correct and `.claude/logs/` is writable.                              |
| Compaction loses workflow context                     | Ledger maintenance      | Check that the orchestrator updated `.claude/state/agentic-testing-state.md` before compaction.                                      |
| Hook appears not to run in another harness            | Harness integration     | Confirm that harness supports the same lifecycle events and tool matcher names; Claude Code settings are not automatically portable. |

## Failure classification

Do not classify a failure from its symptom alone. Gather evidence and use one of:

- `environment`: app unavailable, invalid target, rate limiting or dependency outage.
- `test`: locator, fixture, assertion, test data or synchronization defect.
- `application`: observed product behaviour contradicts the approved spec.
- `specification`: missing, ambiguous or contradictory expected behaviour.
- `unknown`: evidence is insufficient; state what is missing.

A failure hook records context; it does not decide the cause or repair the failure.
Use traces, API logs, test reports and repeat-run results to support the classification.
