# Acceptance spec: <Feature>

<!--
Copy this file to specs/features/<feature>.md and delete these comments.
Steps, expected results and Why are the behaviour a product owner can read.
The Test design line is for the generator. Keep selectors, test ids, URLs,
status codes and field names out of the steps.
Every scenario has an id that never changes and is never reused. The test title is the
scenario title without the id.
spec:check requires Covers and Oracle on every block. Covers is the GitLab
requirement issue. See specs/templates/README.md.
-->

**App spec**: `bjjeire-java/specs/features/<feature>.md`
**Requirements**: `bjjeire/requirements` · epic `&<n>`
**Slice**: `tests/features/<feature>/` · `src/ui/pages/<feature>/` · `src/api/features/<feature>/`
**Seeded**: `tests/features/<feature>/seeded.ts`
**Agent seed**: `tests/agents/seed.spec.ts`
**Status**: living · **Reconciled**: YYYY-MM-DD

<One or two sentences: what a visitor can do, and which behaviours this suite does not re-prove because the app repo owns them.>

## Coverage

<!-- One row per requirement issue in the project named above. Criterion is that issue's id. Never the epic. "Owned by" is scenario ids, or "App repo". -->

| Criterion | Owned by    |
| --------- | ----------- |
| `#142`    | UI-1, API-1 |
| `#148`    | App repo    |

## Scenarios

<!--
Optional. An index of scenarios that have a test. A scenario with a block under ## Planned does
not need a line here.
(@smoke) marks the critical journey. (@mobile) marks a phone-only test.
A data-driven title uses one <placeholder> per ${} in the test.
-->

### UI

- UI-1 · visitor should see the <thing> list when opening <Feature> (`@smoke`) · `#142`

### API

- API-1 · client should receive each published <thing> with its details (`@smoke`) · `#142`

## Constraints

- <A rule every scenario obeys, in visitor language.>

## Planned

<!--
One #### block per scenario. Keep the block after the test exists.
Approvals are in specs/approvals/. Editing the title, Covers, Oracle, steps or expected results
ends the approval.
Group blocks under a ### heading when they share setup, and write that setup once.
-->

#### UI-2 · <actor> should <outcome> when <context>

- Covers: `#142`
- Oracle: <the seeded record, a rule in the app spec, or a fixed mock body. Never the app's own calculation.>
- Steps:
  1. When a visitor opens <Feature>
  2. And the visitor <does one thing>
- Expected results:
  - Then <one observable outcome>
- Why: <One sentence: what breaks for the visitor, and why no other test would catch it.>

Test design: UI · @acceptance · `SEEDED_*` · not mocked · default seed

## Held for a product decision

- `<title>` · Question: <what must be decided> · Asked: YYYY-MM-DD · Owner: <who answers>

## Rejected

- `<what to prove>` · T2 · `#142` · `GymMongoRepositoryIT` · Why not T6: <one sentence>

## Findings

- **F1 (open, app repo #<n>)**: <one line in visitor language>. Source: `specs/exploration/<report>.md`.
