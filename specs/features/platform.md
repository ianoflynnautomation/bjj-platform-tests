# Acceptance spec: Platform

**App spec**: `bjjeire-java/specs/features/platform.md` (overlay: `bjjeire-java/specs/stc/platform/spec.md`; design record: `bjjeire-java/specs/006-retire-irish-directory/spec.md`)
**Requirements**: `bjjeire/requirements` · platform epic (`#9001`–`#9016`, and spec 007 slice 4 `#9110`, `#9111`, `#9113`, `#9130`, `#9050`, and spec 009 `#9180`–`#9188`. Provisional: the epic and issues do not exist in GitLab yet; replace these ids when they do)
**Slice**: `tests/features/platform/` · `src/ui/pages/platform/` (planned)
**Seeded**: none of its own. Uses the BJJ Éire competition, account and product seed; the directory seed is gone
**Agent seed**: `tests/agents/seed.spec.ts`
**Status**: planned · **Written**: 2026-12-03

The Irish directory of gyms, events, other organisers' competitions and other stores is retired. Visitors see only
BJJ Éire's own competitions and merch: the navigation offers Competitions and Shop; old directory links land on
a closure page at `/directory-closed`; the home address lands on the first live page. Competitors type their academy,
with names already shown on confirmed sign-ups offered as suggestions. The app's tests own every flag combination,
the 410 answers of the retired API routes, the switch list and the academy-key migration; this suite proves the
visitor's journeys through the real stack.

## Coverage

| Criterion                                   | Owned by                                                                                                         |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `#9001`                                     | App repo (T3 navigation); this suite UI 1                                                                        |
| `#9002`                                     | App repo (T4 routes); planned UI below                                                                           |
| `#9003`                                     | This suite: the existing competition and merch journeys stay green; planned UI below                             |
| `#9004`                                     | App repo (T2 `RetiredDirectoryIT`). No scenario here                                                             |
| `#9005`                                     | App repo (T3 site map, T4 meta tag); planned API below for the header and the site map                           |
| `#9006`                                     | App repo (T4 Competitions page); planned UI below                                                                |
| `#9007`                                     | App repo (T4 Shop page); planned UI below                                                                        |
| `#9008`                                     | App repo (T4, each flag combination); planned UI below for this stack's flag set                                 |
| `#9009`                                     | App repo (T4); planned UI below                                                                                  |
| `#9010`                                     | App repo (T4 themes and links); planned UI below for the phone                                                   |
| `#9011`                                     | App repo (T2 `FeatureFlagIT`). No scenario here                                                                  |
| `#9012`                                     | App repo (T2 migration and account). No scenario here                                                            |
| `#9013`                                     | App repo (T2 route, T4 picker); planned UI below                                                                 |
| `#9014`                                     | App repo (T2). No scenario here                                                                                  |
| `#9015`, `#9016`                            | Operator run-book (`bjjeire-java/docs/directory-archive.md`). No scenario here                                   |
| `#9140`                                     | This suite: UI 16 (name in the header, contact in the footer)                                                    |
| `#9141`                                     | App repo (T4 branding). No separate scenario here                                                                |
| `#9142`                                     | App repo (T3 config parser, T2 startup, T4 error page). No scenario here                                         |
| `#9163`                                     | This suite: UI 17 and 18 (`/about` and the unavailable page)                                                     |
| `#9110`                                     | This suite: UI 19 (the organiser adds a location)                                                                |
| `#9111`                                     | This suite: UI 21 (a visitor reads times in the location's zone)                                                 |
| `#9112`                                     | App repo (T2 `LocationIT`). No scenario here                                                                     |
| `#9113`                                     | This suite: UI 20 (a competition hosted at a chosen location)                                                    |
| `#9130`                                     | This suite: API 22 (seeded records survive start-up)                                                             |
| `#9050`                                     | This suite: API 23 (a basket that spans two locations is refused)                                                |
| `#9182`, `#9187`                            | This suite: the existing smoke, competition and merch journeys, run per environment after it moves (spec 009)    |
| `#9183`                                     | App repo's preview pipeline (`pr-env-validation`). No scenario here                                              |
| `#9186`                                     | This suite: UI 14 (the organisation is still BJJ Éire after the rename)                                          |
| `#9180`, `#9181`, `#9184`, `#9185`, `#9188` | Repo searches, the chart release pipeline, and app T2 (startup with old and new setting names). No scenario here |

## Scenarios (must match test titles)

### UI

1. visitor should see Competitions and Shop in the navigation and no Gyms, Events or About (`@smoke`) · `#9001`
2. visitor should land on Competitions when opening the home page · `#9008`
3. visitor should see only BJJ Éire competitions on Competitions, with no search · `#9003`, `#9006`
4. visitor should still sign up for a BJJ Éire competition from Competitions · `#9003`
5. visitor should see only BJJ Éire merch on Shop, with no store list or search · `#9003`, `#9007`
6. visitor should land on the closure page when following an old directory link <label> · `#9002`
7. visitor should reach Competitions and Shop from the closure page · `#9002`
8. visitor should return to the page before an old directory link when going back · `#9002`
9. visitor should see Shop without the old search when following an old Shop search link · `#9009`
10. visitor should read the closure page on a phone · `#9010`
11. visitor should find no accessibility violations on the closure page · `#9010`
12. account holder should be offered academy names other competitors used, and save one · `#9013`
13. account holder should save an academy name of their own that nobody has used · `#9013`
14. visitor should still see BJJ Éire as the organisation after the platform rename (`@smoke`) · `#9186`

### API and later UI

15. client should find only live pages in the site map and noindex on the closure page · `#9005`
16. visitor should see the organisation's name in the header and its contact email in the footer · `#9140`
17. visitor should leave `/about` the same way as an unknown address · `#9163`
18. visitor should see that the site is unavailable when competitions and the shop are both off · `#9163`
19. organiser should add a location and see it listed · `#9110`
20. organiser should host a competition at a chosen location · `#9113`
21. visitor should see a competition's sign-up times in its location's time zone · `#9111`
22. client should find the seeded records present after start-up, each naming a location · `#9130`
23. client should be refused a checkout that spans two locations · `#9050`

## Planned

### The site without the directory (`#9001`, `#9003`, `#9006`–`#9008`)

#### visitor should see Competitions and Shop in the navigation and no Gyms, Events or About

- Covers: `#9001`
- Oracle: the app spec `specs/features/platform.md` User Story 1 (no Gyms, Events or About entry). Not a calculation shared with the app.
- Steps:
  1. Given BJJ Éire competitions and merch are switched on
  2. When a visitor opens the home page
- Expected results:
  - Then the header offers Competitions and Shop, in that order
  - And the header offers no Gyms, no Events and no About link
  - And the footer quick links offer no Gyms, no Events and no About link

Test design: UI · @acceptance @smoke @competitions-on @merch-on · no data · not mocked · default seed

#### visitor should land on Competitions when opening the home page

- Covers: `#9008`
- Oracle: the app spec `#9008` (the first of Competitions or Shop that is on). Not a calculation shared with the app.
- Steps:
  1. Given BJJ Éire competitions are switched on
  2. When a visitor opens `/`
- Expected results:
  - Then the address is `/competitions`
  - And the main heading is "BJJ Competitions"

Test design: UI · @acceptance @competitions-on · no data · not mocked · default seed

#### visitor should see only BJJ Éire competitions on Competitions, with no search

- Covers: `#9003`, `#9006`
- Oracle: the seeded BJJ Éire competitions `acceptance-open`, `acceptance-opens-later` and `acceptance-closed` (published, upcoming). Not a calculation shared with the app.
- Steps:
  1. Given BJJ Éire competitions are switched on
  2. When a visitor opens Competitions
- Expected results:
  - Then the seeded upcoming BJJ Éire competitions are listed, earliest first
  - And there is no search box
  - And no card links to another organiser's website

Test design: UI · @acceptance @competitions-on · `acceptance-*` BJJ Éire competitions (seeded) · not mocked · default seed

#### visitor should still sign up for a BJJ Éire competition from Competitions

- Covers: `#9003`
- Oracle: the competitions spec's sign-up journey, unchanged. Not a calculation shared with the app.
- Steps:
  1. Given BJJ Éire competitions are switched on
  2. And an account holder with a complete profile is signed in
  3. When they open Competitions and choose `acceptance-open`
  4. And they choose Sign up
- Expected results:
  - Then the sign-up page for `acceptance-open` opens with its eligible divisions

Test design: UI · @acceptance @competitions-on @local-sign-in · `acceptance-open` (seeded) · not mocked · default seed. Stop before Stripe: the payment half is the competitions spec's.

#### visitor should see only BJJ Éire merch on Shop, with no store list or search

- Covers: `#9003`, `#9007`
- Oracle: the seeded published products. Not a calculation shared with the app.
- Steps:
  1. Given merch is switched on
  2. When a visitor opens Shop
- Expected results:
  - Then the main heading is "Shop"
  - And the seeded published products are listed
  - And there is no store card and no search box

Test design: UI · @acceptance @merch-on · seeded products · not mocked · default seed

### Old links (`#9002`, `#9005`, `#9009`, `#9010`)

#### visitor should land on the closure page when following an old directory link <label>

- Covers: `#9002`
- Oracle: the app spec User Story 2 (`/gyms/*`, `/events/*`, `/stores/*` lead to `/directory-closed`). Not a calculation shared with the app.
- Steps:
  1. When a visitor opens <address>
- Expected results:
  - Then the address is `/directory-closed`
  - And the main heading is "The BJJ Éire directory has closed"
  - And the page links to Competitions and to Shop
  - And no error page is shown

Test design: UI · @acceptance @competitions-on @merch-on · data-driven over one address per retired area: `to a gym` (`/gyms/some-old-gym`), `to Events` (`/events`) and `to a store` (`/stores/some-old-store`). The other addresses are a T4 recommendation below · not mocked · default seed

#### visitor should reach Competitions and Shop from the closure page

- Covers: `#9002`
- Oracle: the app spec User Story 2. Not a calculation shared with the app.
- Steps:
  1. Given BJJ Éire competitions and merch are switched on
  2. When a visitor opens `/gyms`
  3. And the visitor chooses the Competitions link
- Expected results:
  - Then the address is `/competitions`
  - And going back returns to the closure page
  - And from there the Shop link opens `/shop`

Test design: UI · @acceptance @competitions-on @merch-on · no data · not mocked · default seed

#### visitor should return to the page before an old directory link when going back

- Covers: `#9002`
- Oracle: the app spec User Story 2 (the redirect replaces the history entry). Not a calculation shared with the app.
- Steps:
  1. When a visitor opens Competitions
  2. And the visitor opens `/gyms`
  3. And the visitor goes back
- Expected results:
  - Then the address is `/competitions`

Test design: UI · @acceptance · no data · not mocked · default seed

#### visitor should see Shop without the old search when following an old Shop search link

- Covers: `#9009`
- Oracle: the app spec User Story 2 (a stale query on `/shop` is dropped). Not a calculation shared with the app.
- Steps:
  1. Given merch is switched on
  2. When a visitor opens `/shop?search=aran`
- Expected results:
  - Then the address is `/shop` with no query
  - And the main heading is "Shop"
  - And no error is shown

Test design: UI · @acceptance @merch-on · no data · not mocked · default seed

#### client should find only live pages in the site map and noindex on the closure page

- Covers: `#9005`
- Oracle: the app spec User Story 2 (site map: `/`, `/competitions`, `/shop`; no `/about` and no `/unavailable`; `X-Robots-Tag: noindex` on the closure page and old addresses). Not a calculation shared with the app.
- Steps:
  1. When a client requests the site map from the app
  2. And requests `/directory-closed` and `/gyms` from the app host
- Expected results:
  - Then the site map lists exactly the home page, Competitions and Shop
  - And it lists no `/about`, `/unavailable`, `/gyms`, `/events`, `/stores` or `/directory-closed` address
  - And both responses carry `X-Robots-Tag: noindex`

Test design: API (static files on the app host) · @acceptance · not mocked. Caddy sets the header, so it runs where the frontend image serves the app (docker, dev), not against the Vite dev server.

#### visitor should read the closure page on a phone

- Covers: `#9010`
- Oracle: the app spec User Story 2. Not a calculation shared with the app.
- Steps:
  1. When a visitor opens `/events` on a phone
- Expected results:
  - Then the heading and the links are visible without sideways scrolling
  - And the links are at least 44 px tall

Test design: UI · @acceptance @mobile · no data · not mocked · default seed. Describe tags `@platform @ui @mobile`. Use the shared `expectNoSidewaysScroll` helper.

#### visitor should find no accessibility violations on the closure page

- Covers: `#9010`
- Oracle: axe WCAG 2.1 A/AA. Not a calculation shared with the app.
- Steps:
  1. When a visitor opens `/directory-closed`
- Expected results:
  - Then axe reports no violations, in the dark theme and in the light theme

Test design: UI · @acceptance @a11y · no data · not mocked · default seed

### Academies (`#9013`)

#### account holder should be offered academy names other competitors used, and save one

- Covers: `#9013`
- Oracle: the seeded confirmed sign-ups' academy names (seed files). Not a calculation shared with the app.
- Steps:
  1. Given BJJ Éire competitions are switched on
  2. And an account holder is signed in
  3. When they open their profile and type the first letters of a seeded academy name
  4. And they choose that suggestion
  5. And they save
- Expected results:
  - Then the suggestion is offered
  - And the profile shows that academy name after a reload

Test design: UI · @acceptance @competitions-on @local-sign-in · seeded confirmed sign-ups · not mocked · default seed

#### account holder should save an academy name of their own that nobody has used

- Covers: `#9013`
- Oracle: the app spec User Story 4 (free text is kept). Not a calculation shared with the app.
- Steps:
  1. Given BJJ Éire competitions are switched on
  2. And an account holder is signed in
  3. When they open their profile, type a unique academy name and save
- Expected results:
  - Then the profile shows that exact name after a reload
  - And no gym directory choice is offered

Test design: UI · @acceptance @competitions-on @local-sign-in · a run-unique name · not mocked · default seed. Restore the account's academy afterwards.

#### visitor should see the organisation's name in the header and its contact email in the footer

- Covers: `#9140`
- Oracle: the organisation name and contact email served in `/config.json` for this stack (the placeholder organisation until a new name is set). Not a calculation shared with the app.
- Steps:
  1. Given competitions are switched on
  2. When a visitor opens the home page
- Expected results:
  - Then the header shows the organisation's name
  - And, when no logo is set, the header shows that name and no logo image
  - And the footer offers the organisation's contact email as a mailto link
  - And the document title contains the organisation's name

Test design: UI · @acceptance @competitions-on · no data · not mocked · default seed. Read the expected name and email from `/config.json`, do not hard-code them.

#### visitor should leave `/about` the same way as an unknown address

- Covers: `#9163`
- Oracle: the app spec `#9163` (`/about` is an unknown address). Not a calculation shared with the app.
- Steps:
  1. Given competitions are switched on
  2. When a visitor opens `/about`
- Expected results:
  - Then the address is `/competitions`
  - And no About page is shown

Test design: UI · @acceptance @competitions-on · no data · not mocked · default seed

#### visitor should see that the site is unavailable when competitions and the shop are both off

- Covers: `#9163`
- Oracle: the app spec `#9163` (the unavailable page only says the site is unavailable). Not a calculation shared with the app.
- Steps:
  1. Given competitions and merch are both switched off
  2. When a visitor opens `/`
- Expected results:
  - Then the address is `/unavailable`
  - And the page says the site is unavailable
  - And it tells no organisation story
  - And the header offers no About link

Test design: UI · @acceptance · both feature flags off · no data · not mocked · a flag fixture with both off, not the default seed's flag set

#### organiser should add a location and see it listed

- Covers: `#9110`
- Oracle: the app spec `#9110` (a location with a name, address, country, time zone and currency is listed). Not a calculation shared with the app.
- Steps:
  1. Given competitions are switched on
  2. And the organiser is signed in
  3. When they open Locations and add a location with a name, street, postcode, city, country `ie`, time zone `Europe/Dublin` and currency `eur`
- Expected results:
  - Then the new location is listed
  - And its country is stored as `IE` and its currency as `EUR`

Test design: UI · @acceptance @competitions-on @local-sign-in · the seeded locations · not mocked · default seed

#### organiser should host a competition at a chosen location

- Covers: `#9113`
- Oracle: the app spec `#9113` (the competition belongs to the chosen location and uses its currency). Not a calculation shared with the app.
- Steps:
  1. Given competitions are switched on
  2. And the organiser is signed in
  3. And the seeded location New York Open exists (`America/New_York`, USD)
  4. When they create a competition and choose New York Open as the hosting location
- Expected results:
  - Then the saved competition names that location
  - And its currency is USD

Test design: UI · @acceptance @competitions-on @local-sign-in · seeded locations · not mocked · default seed. Remove the competition afterwards.

#### visitor should see a competition's sign-up times in its location's time zone

- Covers: `#9111`
- Oracle: the app spec `#9111` (a date that belongs to the location is shown in that zone and labelled with the zone id). The expected clock is that instant in `America/New_York`, worked out by the test. Not a calculation shared with the app.
- Steps:
  1. Given competitions are switched on
  2. And a published competition is hosted at the seeded New York location
  3. When a visitor opens that competition
- Expected results:
  - Then the registration window is shown in `America/New_York`
  - And the window is labelled `America/New_York`
  - And it is not labelled Irish time

Test design: UI · @acceptance @competitions-on · a competition created at the seeded New York location · not mocked · default seed

#### client should find the seeded records present after start-up, each naming a location

- Covers: `#9130`
- Oracle: the app spec `#9130` (the move keeps every seeded competition, sign-up, product and order, and each names a location). Not a calculation shared with the app.
- Steps:
  1. Given the API has started on the test seed
  2. When a client reads the seeded competitions, the finished competition's sign-ups, the catalogue and the seeded orders
- Expected results:
  - Then each of those records is present
  - And each seeded competition and product names one of the organisation's locations
  - And a second start has not duplicated the organisation or its bootstrap location

Test design: API · @acceptance @local-sign-in · seeded competitions, sign-ups, products, orders, organisation and locations · not mocked · default seed. Changed 2026-12-11 when automated: the API shows a location on competitions and products only, so sign-ups (the finished competition's competitors) and orders (the seeded dispatched and refunded ones) are checked as present; the location they carry is the app's T2 migration test's. The organisation is read from `GET /organisation`; "not duplicated" means exactly one location named "BJJ Éire", with the seeded id.

#### client should be refused a checkout that spans two locations

- Covers: `#9050`
- Oracle: the app spec `#9050` (a basket that names two locations is refused, and a published product still appears on the shop). Not a calculation shared with the app.
- Steps:
  1. Given merch is switched on
  2. And two published products belong to two different locations
  3. When a shopper opens the shop
  4. And a client checks out a basket that contains both products
- Expected results:
  - Then the shop lists the published products
  - And the checkout is refused because the products belong to different locations
  - And no stock is held

Test design: API · @acceptance @merch-on · two products at two seeded locations · not mocked · default seed. The shop listing is the visitor's check; the refusal is the API's.

### Platform rename (`#9182`, `#9186`, `#9187`; design record `bjjeire-java/specs/009-bjj-platform-rename/spec.md`)

The platform's infrastructure is renamed to `bjj-platform`: clusters, namespace, databases, charts and settings. The
organisation stays BJJ Éire. `#9182` and `#9187` are proven by the existing smoke, competition and merch journeys,
run against each environment after it moves. A move that loses a journey fails them. One scenario is added, for
`#9186`.

#### visitor should still see BJJ Éire as the organisation after the platform rename

- Covers: `#9186`
- Oracle: the BJJ Éire organisation values in the environment's gitops overlay (name "BJJ Éire", its public address
  and contact email). Unlike `#9140`, which reads `/config.json`, this oracle is outside the app, so a rename that
  wrongly rewrites the organisation's values is caught.
- Steps:
  1. Given an environment that has moved to its renamed cluster, namespace and database
  2. When a visitor opens the home page
- Expected results:
  - Then the header shows "BJJ Éire"
  - And the footer offers the overlay's contact email as a mailto link
  - And the document title contains "BJJ Éire"
  - And no visible text says "BJJ Platform"

Test design: UI · @smoke @acceptance · no flag tag: the header, footer and title render whatever the environment's API serves, so it runs on dev and staging · no data · not mocked · browser flags pinned by `platformTestConfig` · default seed. It guards an invariant, so it also passes before a move. The suite refuses production URLs, so production is checked by hand (spec 009 T063). Test: `platform-rename.ui.acceptance.spec.ts`. Read the expected values from the suite's environment profile, which mirrors the overlay, not from `/config.json`.

## Rejected

- Every retired path (`/gyms`, `/events/:id`, `/stores`, deeper paths) redirects to the closure page · T4 · `#9002` · `src/bjjeire-app` route test for `/gyms/*`, `/events/*`, `/stores/*` · Why not T6: one journey per retired area already proves the redirect through the real stack; the route table is mechanics
- Stale `/shop` query keeps non-directory params such as a campaign tag and drops `search` and `page` · T4 · `#9009` · Shop route test · Why not T6: query-string mechanics; the visitor journey follows one old search link
- Nav and closure-page links per flag combination (competitions off, merch off, both off, `/` lands on `/unavailable`) · T4 · `#9001`, `#9008`, `#9010`, `#9163` · navigation and `/directory-closed` page tests · Why not T6: this stack has one flag set; every combination belongs to the app
- Retired API routes answer 410 `urn:bjjeire:directory-closed` on every method, with and without a token · T2 · `#9004` · `RetiredDirectoryIT` · Why not T6: no visitor sees it, and the app repo owns it
- Switch list omits the six directory flags · T2 · `#9011` · `FeatureFlagIT` · Why not T6: API contract check, owned by the app
- `GET /competition/academies?q=` limits to ten, names only, never a private-profile name, case and accent matching · T2 · `#9013` · academies suggestion IT · Why not T6: query rules; the UI scenario proves one suggestion
- Directory gym id on a profile or organiser merge gets 400 `ACADEMY_GYM_RETIRED`; organiser typed target accepted · T1/T2 · `#9013`, `#9014` · account and organiser validators · Why not T6: invalid-value matrix
- Team key ignores case, spacing and accents; migration of saved academies (including each medallist's academy on a finished leaderboard staying unchanged) · T2 · `#9012` · academy migration IT in bjj-platform · Why not T6: the seed already stores the migrated academy shape, so no seeded journey can prove the migration; the competitions leaderboard scenarios cover how academies render
- Closure page in the competition theme, and each theme's contrast · T4 · `#9010` · `/directory-closed` page test · Why not T6: one axe scenario covers dark and light
- Closing a location that still has a competition to come, or a paid order not yet sent · T2 · `#9112` · `LocationIT` · Why not T6: the refusal is a data rule with seeded edge states; the locations page proves an owner can add a location

## Constraints

- **Flags.** Amended by app spec 007 slice 1: the competitions module follows `Competitions` (`FEATURE_COMPETITIONS`) and Shop follows `Merch`. The directory flags (`Gyms`, `BjjEvents`, `Stores`, `GymsMap`, `EventsMap`) no longer exist. The wire key `Competitions` names the module, so the fixtures keep it and pin it off for shared chrome. Remove the directory-only keys from the flag fixtures in the coordinated pull request.
- **Zod.** The published contract drops the directory paths, `academy.gymId` and `targetGymId`, and adds
  `GET /api/v1/competition/academies`. Spec 007 slice 4 adds the organisation and location routes and requires
  `locationId` on competition and product writes. Regenerate the schemas from the new contract.
