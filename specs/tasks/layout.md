# Test tasks: Layout

- Spec: `specs/features/layout.md`
- Listed: 2026-12-22 by /test-tasks · Approved: `visitor who never chose a theme should keep following their device` (2026-12-22); `visitor should switch between light and dark with the theme control` and `visitor who chose competition mode should see dark mode after the change` (2026-12-22, after the user confirmed competition mode is removed from the app)

## Tasks

- [x] T001 · UI · playwright-test-generator · `visitor who never chose a theme should keep following their device`
  - Covers: `#9191`
  - Files: `tests/layout/theme.ui.acceptance.spec.ts` (the spec's Slice is `tests/layout/`) and the header section page object if it needs a new method
  - Depends on: none
  - Verify: red run · `npm run spec:check -- --feature layout` · repeat-each 5
  - Status: done

- [x] T002 · UI · playwright-test-generator · `visitor should switch between light and dark with the theme control`
  - Covers: `#9190`, `#9196`
  - Files: `tests/layout/theme.ui.acceptance.spec.ts`, `src/ui/pages/sections/header.section.ts`; replaces scenario 12 (`visitor should return to dark mode after cycling through every theme`), withdrawn with its test
  - Depends on: T001
  - Verify: red run · `npm run spec:check -- --feature layout` · repeat-each 5
  - Status: done

- [x] T003 · UI · playwright-test-generator · `visitor who chose competition mode should see dark mode after the change`
  - Covers: `#9191`
  - Files: `tests/layout/theme.ui.acceptance.spec.ts`; replaces scenario 10 (`visitor should keep competition mode after reloading the page`), withdrawn with its test
  - Depends on: T002 (same file)
  - Verify: red run · `npm run spec:check -- --feature layout` · repeat-each 5
  - Status: done (reopened once; fixed 2026-12-22)

- [x] T004 · UI · playwright-test-healer · heal `visitor should keep light mode after reloading the page`
  - Covers: none (scenario 11, grandfathered)
  - Files: `tests/layout/theme.ui.acceptance.spec.ts`, `src/ui/pages/sections/header.section.ts`, `src/ui/pages/sections/header.constants.ts`
  - Why: its setup clicks "Switch to competition mode", which the app removed. Same title and assertion; then drop `Theme.Competition` and the three-step cycle from the header page object, as `layout.md` directs
  - Depends on: T003
  - Verify: the test passes · `--repeat-each=5` · typecheck
  - Status: done (reopened once; fixed 2026-12-22)

## Not in this list

- proposed: the other untested Planned blocks in `layout.md`, not named in this run

## Evidence

### T001 (2026-12-22, playwright-test-generator)

- Files: `tests/layout/theme.ui.acceptance.spec.ts` (new test), `src/ui/pages/sections/header.section.ts` (`readTheme()`, asserts nothing), `specs/features/layout.md` (scenario 13; later scenarios renumbered 14–21, with the Files and Constraints numbers updated)
- Red run: failed as intended twice. First visit flipped to light: Expected "light", Received "dark". Second visit flipped to dark: `toHaveClass(/\bdark\b/)` received "". Both restored.
- `npm run spec:check -- --feature layout`: passed (21 scenarios match `tests/layout/`)
- Run: passed once on chromium-desktop; `--repeat-each=5`: 5 passed
- Typecheck passed; oxlint passed (Prettier flagged only files under `agentic-kit/`)
- No spec versus app discrepancy

### T002 and T003 (2026-12-22, playwright-test-generator)

- T002:
  - Files: `tests/layout/theme.ui.acceptance.spec.ts` (scenario 12's test deleted, new test 22); `header.section.ts` (`readThemeView()`, `expectNoCompetitionModeControl()`; `readTheme()` now uses `waitFor()`, per the T001 review).
  - Red run: flipped the light-mode expectation to dark. Failed at `Then the page is in light mode…`: expected `"theme": "dark"`, received `"theme": "light"`. Restored.
  - The no-competition-control step asserts absence only, so it is not red-proven.
  - Run: 1 passed. `--repeat-each=5`: 5 passed.
- T003:
  - Files: the same spec file (scenario 10's test deleted, new test 23); `header.section.ts` (`saveThemeBeforeVisit()`: an init script seeds `bjjeire-theme=competition` once per tab behind a sessionStorage marker); `header.constants.ts` (`THEME_STORAGE_KEY`).
  - The device is set to light, so dark can come only from the saved value.
  - Red run: asserted light after the first load. Failed: `not.toHaveClass(/\bdark\b/)` received `class="dark"`. Restored.
  - Run: 1 passed. `--repeat-each=5`: 5 passed.
- Spec: scenarios 10 and 12 are now withdrawn bullets (2026-12-22); new scenarios 22 and 23. `npm run spec:check -- --feature layout` passed (21 scenarios). Typecheck passed.

### T004 (2026-12-22, playwright-test-healer)

- Classification: test drift. The setup clicked the removed "Switch to competition mode" button.
- Fix: the Given step switches straight to light. The title, steps and assertion are unchanged.
- Page object: `Theme.Competition`, its label and the competition branches are removed from `header.constants.ts` and `header.section.ts`. `RETIRED_THEME_VALUE` holds the legacy saved value for scenario 23. `expectTheme` always asserts that no `competition` class is set.
- Also fixed: `tests/features/competitions/competitions-address.ui.acceptance.spec.ts`, the test `visitor should keep their theme when opening a BJJ Éire competition`. Its Given step ("a visitor who has chosen light mode") no longer passes through competition mode.
- Runs:
  - Healed test: 1 passed. `--repeat-each=5`: 5 passed.
  - Whole theme file: 5 passed. Typecheck passed. Spec check passed.
  - Orchestrator run of the theme file plus the competitions test: 6 passed.

## Validation

### 2026-12-22

1. `[PASS]` Spec agreement: `npm run spec:check -- --feature layout`. Result: 21 scenarios match `tests/layout/`.
2. Static checks:
   - `[PASS]` typecheck.
   - `[PASS]` oxlint and Prettier on the T001 files.
   - `[FAIL]` `npm run lint`: Prettier flags 78 files under `agentic-kit/`, none of them from T001.
3. `[PASS]` Evidence: two red runs, each failing for the right reason. `--repeat-each=5`: 5 passed.
4. `[PASS]` Traceability:
   - Scenario 13 is the test's exact title.
   - Covers `#9191` could not be checked, because `layout.md` has no `## Coverage` section (an older format).
5. `[PASS]` Run once: `PLAYWRIGHT_HTML_OPEN=never npx playwright test -c playwright.ui.config.ts tests/layout/theme.ui.acceptance.spec.ts --project=chromium-desktop`. Result: T001's test passed; 3 failed, 2 passed.
   - The 3 failures are pre-existing tests that T001 did not change: `visitor should keep competition mode after reloading the page`, `visitor should keep light mode after reloading the page` and `visitor should return to dark mode after cycling through every theme`.
   - Each waits for the button "Switch to competition mode". The live header offers only "Switch to light mode".
   - The app has shipped the change that retires competition mode, which this spec's Planned note anticipated.
   - Recommend `/triage`. The planned blocks that replace scenarios 10 and 12 are now unblocked.
6. `[PASS]` Review (playwright-test-reviewer): no correctness finding. Non-blocking findings, most important first:
   1. The Given step relies on a fresh context and does not remove a saved theme. A stale storage state could fail it falsely, but never pass it falsely. Scenario 9 has the same exposure.
   2. `readTheme()` uses `expect(...).toBeVisible()`, although its comment says "Asserts nothing". The house pattern is `waitFor()`.
   3. `layout.md` is stale in three places: "Scenarios 1–20 predate" (line 61), "`Covers` is `none` throughout", and the reconciled date.
   4. The block has no `Why:` line (the planner's text).
   5. The title puts its condition in the actor. It matches the approved block.
   - Renumbering scenarios 14–21 breaks nothing. Squash and coverage key on titles, and no other file cites 13–20.
7. Coverage: no `## Coverage` section. Gaps are the untested Planned blocks: 6 remain in `layout.md`, per `specs/coverage.json`.

Verdict: **passed** for T001. Outstanding: the 3 stale competition-mode tests (above) and review findings 1–3.

### 2026-12-22 (T002–T004)

1. `[PASS]` Spec agreement: `npm run spec:check -- --feature layout`. Result: 21 scenarios agree.
2. `[PASS]` Static checks: typecheck, plus oxlint and Prettier on the changed files.
3. `[PASS]` Evidence: T002 and T003 each have a red run and 5/5 on repeat. T004: 5/5 on repeat.
4. `[PASS]` Traceability: scenarios 22 and 23 are the tests' exact titles. There is no `## Coverage` section to check them against.
5. `[PASS]` Run once: the theme file plus the competitions theme test, 6 passed.
6. `[FAIL]` Review (playwright-test-reviewer), one correctness finding:
   1. **Correctness.** `expectTheme` (`header.section.ts`) can pass on the `dark` class that the inline `index.html` script sets before React applies the theme. Confirmed in the app source: `index.html` adds `dark` itself, mirroring `useTheme`.
      - If `getInitialTheme` stopped mapping `competition` to dark, T003 could still pass.
      - Scenario 11 has the same window.
      - Fix: wait for the React-rendered toggle that offers the other theme before asserting the class.
   2. **Latent flake.** T002 reads the theme once, right after each click. It can fail falsely, but never pass falsely. Fix: `switchTheme` waits for the opposite control.
   3. The Planned note in `layout.md` is stale (the change has shipped; the replacements are 22 and 23). Also stale: the three lines from the T001 review.
   4. A summary sentence for the withdrawals, as in `competitions.md`, is optional.
   5. The absence-only step has not been seen to fail. A one-run regex flip would prove its locator works.
   6. The Given step in T002 asserts.
   7. `saveThemeBeforeVisit` sits in the header page object.
   - Squash: the two withdrawn titles leave orphan cases. Preview `npm run squash:prune`.
7. Coverage: no `## Coverage` section. The untested Planned blocks remain the gaps.

Verdict: **failed**. T003 and T004 are reopened for finding 1.

### 2026-12-22 (re-validation after the fixes)

Fixes:

- Generator:
  - `expectTheme` waits for the React-rendered control before it asserts the class.
  - `switchTheme` waits for the control to flip.
  - `layout.md` notes corrected (prose only).
- The re-review found the same gap in `readTheme()` (T001's first-visit read). Fixed in two rounds:
  - The generator made it wait for the control. It still read the class, so the gap stayed open.
  - The orchestrator made it take the theme from the control's label, which comes from React's state. That made scenario 22 stop checking the class after a click. The orchestrator then made `readThemeView()` read the class again.

Checks:

1. `[PASS]` Spec agreement: 21 scenarios agree.
2. `[PASS]` Static checks: typecheck, plus oxlint and Prettier on the changed files.
3. `[PASS]` Evidence: test-side red runs, each in a temporary test that was then deleted:
   - The inline script forced to dark on a light device: `readTheme()` returned light (Expected "dark", Received "light").
   - The label flipped but the class stayed dark: scenario 22's assertion failed (`"theme": "dark"`).
   - The generator's earlier proof: `expectTheme(Dark)` fails when React says light.
   - Theme file with `--repeat-each=5`: 25 passed.
4. `[PASS]` Traceability: unchanged since the last validation.
5. `[PASS]` Run once: theme, competitions theme test, header.ui and mobile-nav, 13 passed.
6. `[PASS]` Review (playwright-test-reviewer, three short re-reviews): no correctness finding remains.
   - Note: `readThemeView()` reads the class consistently only straight after a click, which is how it is used today.
7. Coverage: unchanged. The untested Planned blocks in `layout.md` remain the gaps.

Verdict: **passed** for T001–T004.

- Limit: the old class-only check was never seen passing wrongly. The gap was a timing window, so the red runs show the new checks fail, not that the old ones passed.
- Outstanding:
  - Squash: the two withdrawn titles leave orphan cases. Preview `npm run squash:prune`.
  - Non-blocking review notes: the T002 Given step asserts; `saveThemeBeforeVisit` sits in the header page object; the absence-only step is not red-proven.
