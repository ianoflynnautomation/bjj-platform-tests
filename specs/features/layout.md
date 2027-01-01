# Acceptance spec: App shell and layout

**App spec**: `bjjeire-java/specs/system-architecture.md` (SPA shell, routing, feature flags)
**Requirements**: `bjjeire/requirements` · epic `&8`
**Slice**: `tests/layout/` · `src/ui/pages/sections/` · `src/ui/fixtures/base.ts`
**Agent seed**: `tests/agents/seed.spec.ts` (project `agent-seed`: signed in, flags pinned on, shell mounted)
**Seeded**: none (the shell needs no data; list pages wait for their route anchor)
**Status**: living · **Reconciled with tests**: 2026-11-10

Cross-cutting behaviour of the shell every feature shares: header and footer navigation,
the mobile menu, routing defaults, document titles, themes, page structure and reflow,
and what a disabled feature does to the shell. These specs import `@ui/fixtures`, never a
feature's fixtures. The shell has no requirement issue of its own, except the theme
requirements (`#9190`, `#9191`, `#9196`) that the theme scenarios cite. The older scenarios carry
`Covers: none` and the risk is named instead.

## Scenarios (must match test titles)

### UI

- UI-1 · visitor should open <path> by selecting "<name>" in the header · none (one test per header link)
- UI-2 · visitor should open <path> by selecting "<name>" in the footer · none (one test per footer quick link)
- UI-3 · visitor should see every section link after opening the mobile menu · none
- UI-4 · visitor should open <path> and close the menu by selecting "<name>" in the mobile menu · none (one test per header link)
- UI-5 · visitor should be redirected to the default page from an unknown URL · none
- UI-6 · visitor should see the default page when opening the root URL · none
- UI-7 · <Route> page should have a document title and description · none (one test per route)
- UI-8 · visitor should see the tab title change when moving to another page · none
- UI-9 · visitor should see the site in dark mode by default · none
- UI-10 withdrawn 2026-12-22: "visitor should keep competition mode after reloading the page" (the app removed competition mode; replaced by "visitor who chose competition mode should see dark mode after the change").
- UI-11 · visitor should keep light mode after reloading the page · none
- UI-12 withdrawn 2026-12-22: "visitor should return to dark mode after cycling through every theme" (the app removed competition mode; replaced by "visitor should switch between light and dark with the theme control").
- UI-13 · visitor who never chose a theme should keep following their device · `#9191`
- UI-14 · <Route> page should have one main heading · none (one test per route)
- UI-15 · visitor should not need to scroll <Route> sideways on the narrowest phone · none (one test per route, 320px)
- UI-16 · visitor should not need to scroll sideways at common screen widths · none
- UI-17 · visitor should land on Competitions when opening Shop while merch is switched off · none (flag fail-closed)
- UI-18 · visitor should not be offered Shop in the header while merch is switched off · none
- UI-19 · header logo link should keep its accessible structure (`@smoke`) · none (aria baseline)
- UI-20 · footer quick links should keep their accessible structure (`@smoke`) · none (aria baseline)
- UI-21 · footer copyright should keep its accessible structure · none (aria baseline)
- UI-22 · visitor should switch between light and dark with the theme control · `#9190`, `#9196`
- UI-23 · visitor who chose competition mode should see dark mode after the change · `#9191`
- UI-24 · visitor should keep their theme when moving between public, account and admin pages · `#9195`
- UI-25 · visitor should get the site's fonts from the site itself · `#9193`
- UI-26 · visitor on a phone should reach the basket from the header · `#9199`, `#9192`
- UI-27 · visitor should see a neutral placeholder on a competition card when the organisation has no logo · `#9198`, `#3006`

Files: 1 `header.ui`, 2 `footer.ui`, 3–4 and 26 `mobile-nav.ui`, 5–6 `routing.ui`, 7–8 `seo.ui`,
9, 11, 13, 22–24 `theme.ui`, 25 and 27 `assets.ui`, 14–16 `page-structure.ui`, 17–18 `feature-flags.ui` (file-scoped
`featureFlagOverrides` with `Merch: false`; the directory's `Stores` flag is retired), 19 `header.snapshot`, 20–21 `footer.snapshot`,
all `*.acceptance.spec.ts` under `tests/layout/`.

## Constraints

- Navigate with `gotoAppShell`; the shell is mounted before any route anchor exists.
- Header link names and paths come from `src/ui/pages/sections/header.constants.ts`
  (the footer reuses them), so a renamed section changes one table and every
  data-driven title with it. The route tables for titles, headings and the a11y sweep
  are local to their spec files; keep them in step with the header links.
- Feature flags are pinned on by the auto fixture. Only 17–18 vary them, at file scope.
- Reflow is asserted with `expectNoSidewaysScroll`; a long seeded name that breaks a card
  is a feature finding (see `specs/exploration/2026-10-31-stores-review.md` F2, F3).
- Aria snapshots are platform-independent; screenshots, where added, are per platform.
- Scenario 21 pins the browser's date to 2026, the year its baseline was taken; the app's footer unit test owns showing the
  current year.

## Planned

Scenarios 1–12 and 14–21 predate the Planned convention. New scenarios get a block here first.

### Light and dark themes (app platform User Story 14, ADR-0031)

Competition mode is retired. The app shipped the change (confirmed by the user on 2026-12-22):
scenarios 10 and 12 are withdrawn, replaced by 23 and 22, and `Theme.Competition` and the
three-step cycle are removed from `header.constants.ts` and `header.section.ts`.

#### UI-22 · visitor should switch between light and dark with the theme control

- Covers: `#9190`, `#9196`
- Oracle: the app spec `#9190` and `#9196`. Not a calculation shared with the app.
- Steps:
  1. Given a visitor on the default page in dark mode
  2. When they select "Switch to light mode"
  3. And then select "Switch to dark mode"
- Expected results:
  - Then the page is in light mode and the control reads "Switch to dark mode"
  - And then the page is back in dark mode and the control reads "Switch to light mode"
  - And no control offers competition mode

Test design: UI · @acceptance · no data · not mocked · default seed. Assert on the
`<html>` class and the control's name, not on a colour. Replaces scenario 12.

#### UI-23 · visitor who chose competition mode should see dark mode after the change

- Covers: `#9191`
- Oracle: the app spec `#9191`. Not a calculation shared with the app.
- Steps:
  1. Given a browser whose saved theme is competition mode
  2. When the visitor opens the site
- Expected results:
  - Then the page is in dark mode and no competition class is set
  - And after a reload it is still dark mode

Test design: UI · @acceptance · no data · not mocked · set the saved value before
navigation with an init script. Replaces scenario 10.

#### UI-13 · visitor who never chose a theme should keep following their device

- Covers: `#9191`
- Oracle: the app spec `#9191`: with no saved choice the site follows the device's light or dark setting. Not a calculation shared with the app.
- Steps:
  1. Given a visitor with no saved theme and a device set to dark
  2. When they open the site, then set the device to light and open the site again
- Expected results:
  - Then the first visit is in dark mode
  - And the second visit is in light mode

Test design: UI · @acceptance · no data · not mocked · switch `colorScheme` with
`page.emulateMedia` between the two loads; never touch the theme control. Found by QA
on 2026-12-12: the site used to save the device setting on the first visit.

#### UI-24 · visitor should keep their theme when moving between public, account and admin pages

- Covers: `#9195`
- Oracle: the app spec `#9195`. Not a calculation shared with the app.
- Steps:
  1. Given a visitor in light mode on the default page
  2. When they open the account area and then the admin area
- Expected results:
  - Then each page is in light mode

Test design: UI · @acceptance · signed in to an account and as the organiser, so the real account and admin pages open · not mocked · default seed.

#### UI-25 · visitor should get the site's fonts from the site itself

- Covers: `#9193`
- Oracle: the app spec `#9193`: fonts are served by the site, never by a third-party font host. Not a calculation shared with the app.
- Steps:
  1. Given a visitor with an empty cache
  2. When they open the default page and the page has finished loading
- Expected results:
  - Then at least one font file was requested
  - And every font request went to the site's own origin

Test design: UI · @acceptance · no data · not mocked · default seed. Record requests
whose resource type is `font`; assert on their origin, not on file names, which carry
build hashes.

#### UI-26 · visitor on a phone should reach the basket from the header

- Covers: `#9199`, `#9192`
- Oracle: the app spec `#9199`: on a phone the basket is in the header; `#9192` (amended 2026-12-12): the header has no Support button.
- Steps:
  1. Given merch is on and the viewport is 320px, then 390px, wide
  2. When the visitor opens the default page
- Expected results:
  - Then the basket link is visible in the header bar without opening the menu
  - And there is no Support button in the header

Test design: UI · @acceptance · no data · not mocked · default seed.

#### UI-27 · visitor should see a neutral placeholder on a competition card when the organisation has no logo

- Covers: `#9198`, `#3006`
- Oracle: the app spec `#9198` (`#3006` as amended): with no logo set, each card is headed by a decorative placeholder; the default favicon and share image are the site's own.
- Steps:
  1. Given the stack's `/config.json` has an empty `logoUrl` and an upcoming competition is seeded
  2. When the visitor opens Competitions
- Expected results:
  - Then each featured card shows the placeholder and no image
  - And the page's icon link points at `/favicon.svg` and `og:image` at `/og-image.png`, and both answer 200

Test design: UI · @acceptance · no data · not mocked · default seed. The card image test
id `bjjeire-competition-card-image` now appears only when a logo is set; the placeholder is
`bjjeire-competition-card-placeholder`. Check that both files answer with an image type: the
site answers an unknown file with its HTML page and 200.

The axe sweep in light and dark for `#9194` belongs in `accessibility.md`, which already
runs per theme, light and dark.

### Moving between pages

#### UI-28 · visitor should see a page from its start when opening it from the footer

- Covers: none, the shell has no requirement issue; the risk is a visitor left at the bottom of the page they asked for
- Status: held · Shop opens scrolled down (bjj-platform#447)
- Oracle: ordinary web navigation, where a link to a different page shows that page from its start, so its main heading is on screen. Not read from the app.
- Steps:
  1. Given a visitor has reached the footer of Competitions
  2. When they select "Shop" in the footer
- Expected results:
  - Then the shop's products are listed
  - And the Shop page's main heading is on screen
- Why: The footer is used from the bottom of a page, so a visitor who stays there sees the end of the next page and may think nothing opened, while the footer link scenario checks only the address and still passes.

Test design: UI · @acceptance @competitions-on @merch-on · seeded competitions and published products · not mocked ·
default seed · desktop viewport. Read only. The Given step also checks that the Competitions main heading is off screen,
so a page too short to scroll cannot pass. Wait for the products before checking the heading, because a page still
loading can be short enough to show it. Assert that the heading is in the viewport, not a scroll offset. Seen live on the
local stack on 2027-01-01 at 1440×900: Shop opened from the Competitions footer, and Competitions opened from the Shop
footer, both stayed scrolled down with the main heading off screen, so this scenario is expected to fail until the app
changes. No app spec states the behaviour: approving this block is the decision that it is required.

## Rejected

- `visitor should see the About page when opening it` here · Why not: About is retired (platform `#9163`,
  `specs/retired/about.md`); `/about` is an unknown address, platform UI 17.
- The theme switch in the phone menu is shown below 360px, where the header bar hides its own · T5 · `#9196` ·
  `src/bjjeire-app` `components/layout/__tests__/navigation-fit.browser.test.tsx` · Why not T6: the switch itself is
  proven (app navigation unit test, UI-22 here); only its visibility at a width is unproven, and that is a header layout rule
- A page whose code fails to load, for example after a redeploy, shows a message and not a blank site · T4 · none ·
  `src/bjjeire-app` route-level integration test · Why not T6: the failure is forced at the route loader. From reading
  the code on 2027-01-01, no error boundary wraps the routes; not observed running
