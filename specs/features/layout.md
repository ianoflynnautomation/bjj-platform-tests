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
feature's fixtures. There is no requirement issue for the shell; `Covers` is `none`
throughout and the risk is named instead.

## Scenarios (must match test titles)

### UI

1. visitor should open <path> by selecting "<name>" in the header · none (one test per header link)
2. visitor should open <path> by selecting "<name>" in the footer · none (one test per footer quick link)
3. visitor should see every section link after opening the mobile menu · none
4. visitor should open <path> and close the menu by selecting "<name>" in the mobile menu · none (one test per header link)
5. visitor should be redirected to the default page from an unknown URL · none
6. visitor should see the default page when opening the root URL · none
7. <Route> page should have a document title and description · none (one test per route)
8. visitor should see the tab title change when moving to another page · none
9. visitor should see the site in dark mode by default · none
10. visitor should keep competition mode after reloading the page · none
11. visitor should keep light mode after reloading the page · none
12. visitor should return to dark mode after cycling through every theme · none
13. <Route> page should have one main heading · none (one test per route)
14. visitor should not need to scroll <Route> sideways on the narrowest phone · none (one test per route, 320px)
15. visitor should not need to scroll sideways at common screen widths · none
16. visitor should land on Competitions when opening Shop while merch is switched off · none (flag fail-closed)
17. visitor should not be offered Shop in the header while merch is switched off · none
18. header logo link should keep its accessible structure (`@smoke`) · none (aria baseline)
19. footer quick links should keep their accessible structure (`@smoke`) · none (aria baseline)
20. footer copyright should keep its accessible structure · none (aria baseline)

Files: 1 `header.ui`, 2 `footer.ui`, 3–4 `mobile-nav.ui`, 5–6 `routing.ui`, 7–8 `seo.ui`,
9–12 `theme.ui`, 13–15 `page-structure.ui`, 16–17 `feature-flags.ui` (file-scoped
`featureFlagOverrides` with `Merch: false`; the directory's `Stores` flag is retired), 18 `header.snapshot`, 19–20 `footer.snapshot`,
all `*.acceptance.spec.ts` under `tests/layout/`.

## Constraints

- Navigate with `gotoAppShell`; the shell is mounted before any route anchor exists.
- Header link names and paths come from `src/ui/pages/sections/header.constants.ts`
  (the footer reuses them), so a renamed section changes one table and every
  data-driven title with it. The route tables for titles, headings and the a11y sweep
  are local to their spec files; keep them in step with the header links.
- Feature flags are pinned on by the auto fixture. Only 16–17 vary them, at file scope.
- Reflow is asserted with `expectNoSidewaysScroll`; a long seeded name that breaks a card
  is a feature finding (see `specs/exploration/2026-10-31-stores-review.md` F2, F3).
- Aria snapshots are platform-independent; screenshots, where added, are per platform.

## Planned

Scenarios 1–20 predate the Planned convention. New scenarios get a block here first.

### Light and dark themes (app platform User Story 14, ADR-0031)

Competition mode is retired. When the app ships the change, scenario 10 is removed,
scenario 12 becomes the toggle below, and `header.constants.ts` and
`header.section.ts` drop `Theme.Competition` and the three-step cycle.

#### visitor should switch between light and dark with the theme control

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

#### visitor who chose competition mode should see dark mode after the change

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

#### visitor who never chose a theme should keep following their device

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

#### visitor should keep their theme when moving between public, account and admin pages

- Covers: `#9195`
- Oracle: the app spec `#9195`. Not a calculation shared with the app.
- Steps:
  1. Given a visitor in light mode on the default page
  2. When they open the account area and then the admin area
- Expected results:
  - Then each page is in light mode

Test design: UI · @acceptance · signed in as the organiser · not mocked · default seed.

#### visitor should get the site's fonts from the site itself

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

#### visitor on a phone should reach the basket from the header

- Covers: `#9199`, `#9192` (amended 2026-12-12: no Support button)
- Oracle: the app spec `#9199`: on a phone the basket is in the header; `#9192`: the header has no Support button.
- Steps:
  1. Given merch is on and the viewport is 320px, then 390px, wide
  2. When the visitor opens the default page
- Expected results:
  - Then the basket link is visible in the header bar without opening the menu
  - And there is no Support button in the header

Test design: UI · @acceptance · no data · not mocked · default seed.

#### visitor should see a neutral placeholder on a competition card when the organisation has no logo

- Covers: `#9198`, `#3006` (amended)
- Oracle: the app spec `#9198`: with no logo set, each card is headed by a decorative placeholder; the default favicon and share image are the site's own.
- Steps:
  1. Given the stack's `/config.json` has an empty `logoUrl` and an upcoming competition is seeded
  2. When the visitor opens Competitions
- Expected results:
  - Then each featured card shows the placeholder and no image
  - And the page's icon link points at `/favicon.svg` and `og:image` at `/og-image.png`, and both answer 200

Test design: UI · @acceptance · no data · not mocked · default seed. The card image test
id `bjjeire-competition-card-image` now appears only when a logo is set; the placeholder is
`bjjeire-competition-card-placeholder`.

The axe sweep in light and dark for `#9194` belongs in `accessibility.md`, which already
runs per theme, light and dark.

## Rejected

- `visitor should see the About page when opening it` here · Why not: About is retired (platform `#9163`,
  `specs/retired/about.md`); `/about` is an unknown address, platform UI 17.
