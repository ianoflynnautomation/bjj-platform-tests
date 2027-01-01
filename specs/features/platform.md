# Acceptance spec: Platform

**App spec**: `bjjeire-java/specs/features/platform.md` (overlay: `bjjeire-java/specs/stc/platform/spec.md`; design record: `bjjeire-java/specs/006-retire-irish-directory/spec.md`)
**Requirements**: `bjjeire/requirements` · platform epic (`#9001`–`#9016`, and spec 007 slice 4 `#9110`, `#9111`, `#9113`, `#9130`, `#9050`, and spec 009 `#9180`–`#9188`, and spec 010 features page `#9200`–`#9206`. Provisional: the epic and issues do not exist in GitLab yet; replace these ids when they do)
**Slice**: `tests/features/platform/` · `src/ui/pages/platform/`
**Seeded**: `tests/features/platform/seeded.ts`: staff logins, locations, the paid order and the medallist, over the BJJ Éire competition, account and product seed; the directory seed is gone
**Agent seed**: `tests/agents/seed.spec.ts`
**Status**: living · **Written**: 2026-12-03 · **Reconciled with tests**: 2026-12-31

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
| `#9163`                                     | This suite: UI 17, 18 and 29 (`/about`, the unavailable page, and a switch list that fails to load)              |
| `#9107`                                     | This suite: UI 30 (the front desk's orders); the coach's sign-ups are held                                       |
| `#9101`                                     | Held below (invitation, passkey and sign-in link need a stack with local sign-in off)                            |
| `#9102`, `#9103`, `#9104`                   | This suite: UI 24, 25 and 26 (the manager's location, the front desk's area, the only owner)                     |
| `#9105`, `#9106`, `#9133`                   | App repo (T2 `StaffManagementIT` for the first two). See Rejected; no T6 test here                               |
| `#9131`, `#9132`                            | This suite: UI 27 and 28 (the athlete's history, the first owner)                                                |
| `#9150`, `#9151`, `#9152`                   | App repo (T2 `HoldSweepLockIT`, `FreshPrivateReadIT`, `TenantObservabilityIT`). No scenario here                 |
| `#9110`                                     | This suite: UI 19 (the organiser adds a location)                                                                |
| `#9111`                                     | This suite: UI 21 (a visitor reads times in the location's zone)                                                 |
| `#9112`                                     | App repo (T2 `LocationIT`). No scenario here                                                                     |
| `#9113`                                     | This suite: UI 20 (a competition hosted at a chosen location)                                                    |
| `#9130`                                     | This suite: API 22 (seeded records survive start-up)                                                             |
| `#9050`                                     | This suite: API 23 (a basket that spans two locations is refused)                                                |
| `#9182`, `#9187`                            | This suite: the existing smoke, competition and merch journeys, run per environment after it moves (spec 009)    |
| `#9183`                                     | App repo's preview pipeline (`pr-env-validation`). No scenario here                                              |
| `#9186`                                     | This suite: UI 14 (the organisation is still BJJ Éire after the rename)                                          |
| `#9120`                                     | This suite: UI under Payments (the fee before anything is sold; onboarding leaves for Stripe)                    |
| `#9124`                                     | This suite: UI under Payments (no figures for a coach); the manager's own-location figures are held below        |
| `#9121`                                     | Held below (the suite cannot complete a payment); app T2 `ConnectedSignUpIT` owns the routing                    |
| `#9122`, `#9123`, `#9125`                   | App repo (T2 `ConnectedSignUpIT`, `ConnectedOrderIT`, `PaymentSettingsIT`; T4 payments page). No scenario here   |
| `#9051`                                     | `shop.md` (paid order, stock and the Dashboard tab). No scenario here                                            |
| `#9160`                                     | `competitions.md` (existing journeys unchanged). No scenario here                                                |
| `#9180`, `#9181`, `#9184`, `#9185`, `#9188` | Repo searches, the chart release pipeline, and app T2 (startup with old and new setting names). No scenario here |
| `#9200`–`#9206`                             | Planned below, including the features page while both switches are off (`#9200`)                                 |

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
24. manager should see only their own location's competitions and be refused another location's · `#9102`
25. front desk should see orders only, and be told the competitions area is not theirs · `#9103`
26. owner should be refused removing the only owner · `#9104`
27. account holder should see the same profile, sign-ups and medals after the move · `#9131`
28. organiser should sign in as the first owner and still run a competition · `#9132`
29. visitor should see that the site is unavailable when the list of switches cannot be loaded · `#9163`
30. front desk should see an order's delivery details without the shopper's email or phone · `#9107`
31. owner should see each feature and whether the plan includes it · `#9200`
32. coach should be refused the features page · `#9205`
33. coach should not be offered the sales figures or the payment settings · `#9124`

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

Test design: UI · @acceptance @competitions-on · `acceptance-*` BJJ Éire competitions (seeded) · not mocked · default seed. Competition tests publish their own for a few seconds, so check the seeded names and their order, and that every card is a BJJ Éire one, never the exact list.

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

#### visitor should see that the site is unavailable when the list of switches cannot be loaded

- Covers: `#9163`
- Oracle: the app spec `#9163` (when both are off, or the switch list fails to load, the visitor sees a short page that only says the site is unavailable). Not a calculation shared with the app.
- Steps:
  1. Given the list of switches cannot be loaded
  2. When a visitor opens the home page
- Expected results:
  - Then the page says the site is unavailable
  - And the header offers neither Competitions nor Shop
- Why: a visitor who arrives while the list is failing must get a plain answer, not a blank page or a link to a page that will not load, and the scenario with both switched off never makes the request fail.
- Status: approved

Test design: UI · @acceptance · no data · mocked: the switch list request fails (error state) · default seed. No browser flag override at all, because an override wins over the request: the spec sets `featureFlagOverrides: {}`, which both flags being optional allows. Automated in `platform-organisation.ui.acceptance.spec.ts` and run against the local stack.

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

### Staff logins (`#9101`–`#9104`, `#9107`, `#9131`, `#9132`; design record `bjjeire-java/specs/007-tenant-ready-app/spec.md` slice 5, ADR-0024)

The test seed has one active login per role (`bjjeire-java/seeder/data-test/staff-logins/acceptance-staff.json`): `owner@bjjeire.test` (every location), `manager@bjjeire.test` and `front-desk@bjjeire.test` (location `bbbb…`), `coach@bjjeire.test` (location `cccc…`). On the local stack, `POST /api/v1/local-sign-in` with `{ "email" }` signs a login in without a passkey (ADR-0014); with no email it signs in the first active owner.

#### owner should invite a staff member who signs in with the mailed link and registers a passkey

- Covers: `#9101`
- Oracle: the app spec `#9101` (the invitation link works once; redeeming it signs the person in; a passkey registered then signs them in). Not a calculation shared with the app.
- Steps:
  1. Given competitions are switched on
  2. And the owner is signed in
  3. When they open Staff and invite a new email as a coach at the seeded Dublin location
  4. And the invitee opens the link from the mail in Mailpit
  5. And registers a passkey with Chromium's virtual authenticator
  6. And signs out, then signs in with the passkey
- Expected results:
  - Then the invitee is signed in as a coach after each step
  - And Staff lists the new login as active
  - And opening the same mailed link again says it no longer works

Test design: UI · @acceptance @competitions-on @local-sign-in · a unique invitee email per run · not mocked · default seed · CDP `WebAuthn.addVirtualAuthenticator` (ctap2, internal, resident keys, user verification). Remove the login afterwards.

#### visitor should be answered the same way for any email when asking for a sign-in link

- Covers: `#9101`
- Oracle: the app spec `#9101` (a link request is always accepted; only an active login is mailed). Not a calculation shared with the app.
- Steps:
  1. Given the staff sign-in page
  2. When a visitor asks for a sign-in link for `coach@bjjeire.test`, then for an unknown email
- Expected results:
  - Then both requests show the same "check your email" message
  - And Mailpit holds a link for the coach only

Test design: UI · @acceptance · seeded staff logins · not mocked · default seed

#### manager should see only their own location's competitions and be refused another location's

- Covers: `#9102`
- Oracle: the app spec `#9102` (lists hold only the staff member's locations; a record elsewhere is refused with reason `location`). Not a calculation shared with the app.
- Steps:
  1. Given competitions are switched on
  2. And competitions exist at the manager's location and at another location
  3. When `manager@bjjeire.test` opens the admin competitions list
  4. And a client with the manager's token opens the other location's competition
- Expected results:
  - Then the list holds only competitions at the manager's location
  - And the other competition is refused 403 `urn:bjjeire:forbidden` with `reason` `location`
  - And Locations lists the manager's location with no add, edit or close control

Test design: UI + API · @acceptance @competitions-on @local-sign-in · seeded locations, competitions created at two locations · not mocked · default seed

#### coach should see sign-ups without athletes' contact details

- Covers: `#9107`
- Oracle: the app spec `#9107` (a coach sees no email, phone or date of birth). Not a calculation shared with the app.
- Steps:
  1. Given competitions are switched on
  2. And the seeded finished competition has sign-ups
  3. When `coach@bjjeire.test` reads its sign-ups and their CSV
- Expected results:
  - Then each sign-up shows the athlete's name, division and academy
  - And no email, phone or date of birth appears in the page or the CSV
  - And the competition offers no edit form, cancel, move or refund, and the competitions list offers no create form

Test design: UI · @acceptance @competitions-on @local-sign-in · seeded sign-ups (the coach's location must host the finished competition, or the test moves one there first) · not mocked · default seed

#### front desk should see orders only, and be told the competitions area is not theirs

- Covers: `#9103`
- Oracle: the app spec `#9103` (a role is refused what FR-001a does not allow, and nothing changes). Not a calculation shared with the app.
- Steps:
  1. Given competitions and merch are switched on
  2. When `front-desk@bjjeire.test` signs in and opens the admin area
  3. And opens the admin competitions address directly
  4. And a client with the same token tries to edit a competition
- Expected results:
  - Then the tabs offer the shop's orders and no Competitions or Staff tab
  - And a paid order offers dispatch and no "Cancel and refund"
  - And the competitions address says the area is not theirs
  - And the edit is refused 403 with `reason` `role`, and the competition is unchanged

Test design: UI + API · @acceptance @competitions-on @merch-on @local-sign-in · seeded staff logins · not mocked · default seed

#### front desk should see an order's delivery details without the shopper's email or phone

- Covers: `#9107`
- Oracle: the seeded paid order `BJE-20261201-SENDAA` (delivery name, address, item, and the email and phone the seed file stores) and the app spec `#9107` (front desk sees an order's delivery name, address and items only, on screen and in the download). Not a calculation shared with the app.
- Steps:
  1. Given merch is switched on
  2. When `front-desk@bjjeire.test` finds the seeded paid order among the shop's orders
  3. And downloads the order list
- Expected results:
  - Then the order shows the delivery name, address and item
  - And the order shows neither the shopper's email nor the shopper's phone
  - And the downloaded list holds that order with neither of them
- Why: a shopper's contact details reaching the desk, on screen or in a file that leaves the building, is a privacy breach nobody would notice, and the front desk's role scenario and the coach's sign-up scenario never look at them.
- Status: approved

Test design: UI · @acceptance @merch-on @local-sign-in · `SEEDED_FRONT_DESK_LOGIN`, `SEEDED_PAID_ORDER` · not mocked · default seed. Read only: never dispatch or refund the order. Other tests leave paid orders behind, so do not assume the seeded one is on the first page. Find the downloaded row by order number first, so an empty file cannot pass. Seen live on 2026-12-30: the owner's row shows the email and phone, the front desk's row does not. Automated in `platform-staff-front-desk.ui.acceptance.spec.ts`, which opens the download. Amounts are not checked: the app's T2 `StaffScopeIT` owns that part of `#9107`.

#### owner should be refused removing the only owner

- Covers: `#9104`
- Oracle: the app spec `#9104` (the last active owner cannot be demoted or removed: 409 `urn:bjjeire:last-owner`). Not a calculation shared with the app.
- Steps:
  1. Given the seeded organisation has one active owner
  2. When the owner opens Staff and tries to remove their own login, then to make it a manager
- Expected results:
  - Then each attempt shows that the organisation must keep an owner
  - And the owner's login is still listed as an active owner

Test design: UI · @acceptance @local-sign-in · seeded staff logins · not mocked · default seed. Precondition: no other active owner exists (a run that invited one removes it first).

#### account holder should see the same profile, sign-ups and medals after the move

- Covers: `#9131`
- Oracle: the app spec `#9131` (the athlete sign-in and account are unchanged). Not a calculation shared with the app.
- Steps:
  1. Given the seeded medallist account
  2. When they sign in with the athlete sign-in and open their profile, sign-ups and medals
- Expected results:
  - Then the profile, sign-ups and medals are those seeded

Test design: UI · @acceptance @local-sign-in · seeded accounts and sign-ups · not mocked · default seed. The staff
API's refusal is the API scenario below.

#### client should be refused the staff profile with an account holder's token

- Covers: `#9131`
- Oracle: the app spec `#9131` (an athlete's sign-in grants no staff access). Not a calculation shared with the app.
- Steps:
  1. Given the seeded medallist account is signed in with the athlete sign-in
  2. When a client with their token calls `GET /api/v1/staff/me`
- Expected results:
  - Then the call is refused 403 as a problem response

Test design: API · @acceptance @local-sign-in · seeded medallist account · not mocked · default seed. Split from
the UI scenario above so each scenario proves one behaviour at one layer.

#### organiser should sign in as the first owner and still run a competition

- Covers: `#9132`
- Oracle: the app spec `#9132` (the bootstrap owner signs in as owner and every admin task still works). Not a calculation shared with the app.
- Steps:
  1. Given competitions are switched on
  2. When the organiser signs in as the first owner (local sign-in with no email)
  3. And creates, publishes and then cancels a competition
- Expected results:
  - Then the admin area shows the owner's tabs, including Staff
  - And each step succeeds

Test design: UI · @acceptance @competitions-on @local-sign-in · a competition created and removed per run · not mocked · default seed. The once-only invitation at start is the app's T2 (`StaffManagementIT`).

### Payments (`#9120`, `#9124`; design record `bjjeire-java/specs/007-tenant-ready-app/spec.md` slice 6, ADR-0025)

The owner's **Payments** tab (`/admin/payments`) shows the platform fee, where takings are paid (one central account, or one per location) and each account's state: not connected, waiting for Stripe, connected. The test seed connects no account, so central payments are still taken on the platform's own account. Only an owner has the tab.

#### owner should see the platform fee before anything is sold

- Covers: `#9120`
- Oracle: the app spec `#9120` and the clarification of 2026-12-04 (one fee rule for every organisation, 0% for now). Not a calculation shared with the app.
- Steps:
  1. Given competitions are switched on
  2. And the owner is signed in
  3. When they open Payments
- Expected results:
  - Then the platform fee reads 0%
  - And takings are paid into one central account
  - And the central account is not connected, with the note that payments are taken as before until it is

Test design: UI · @acceptance @competitions-on @local-sign-in · no data · not mocked · default seed. No Stripe call: reading the page asks Stripe nothing while no account is waiting. Run it before the onboarding scenario, or accept "waiting for Stripe" as the state once that scenario has run on the same database.

#### owner should be taken to Stripe to connect the organisation's payment account

- Covers: `#9120`
- Oracle: Stripe Connect's onboarding origin (`connect.stripe.com`).
- Steps:
  1. Given competitions are switched on
  2. And the owner is signed in
  3. When they open Payments and choose to connect the central account
- Expected results:
  - Then the owner is taken to Stripe's account onboarding

Test design: UI · @acceptance @competitions-on @local-sign-in @stripe-test · creates one Stripe test connected account per database (the API reuses it on every later run, and the button then reads "Continue with Stripe") · not mocked · local and docker only, with Stripe test keys. Stop at the `connect.stripe.com` navigation; do not interact with Stripe's page. The connection completing is the app's T2 (`PaymentSettingsIT`, `ConnectEventIT`).

#### coach should not be offered the sales figures or the payment settings

- Covers: `#9124`
- Oracle: the app spec `#9124` (the coach sees none of the sales figures) and the FR-001a role table (no settings). The coach's own Dashboard, which has no money figures, is `#9282` (`insights.md`). Not a calculation shared with the app.
- Steps:
  1. Given competitions and merch are switched on
  2. And `coach@bjjeire.test` is signed in
  3. When they open the admin area, then the sales figures' address, then the payments address
- Expected results:
  - Then the admin area offers neither a Sales nor a Payments tab
  - And each address says the page is not theirs

Test design: UI · @acceptance @competitions-on @merch-on @local-sign-in · seeded staff logins · not mocked · default seed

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

### Features the gym uses (`#9200`–`#9206`; design record `bjjeire-java/specs/010-gym-management-insights/spec.md` slice S1, ADR-0032)

The plan decides what the organisation may use. The owner switches Gym features per location and Insights features for the whole organisation. The features page is built. These blocks are not automated yet. The role matrix for every staff role is the app repo's.

#### owner should see each feature and whether the plan includes it

- Covers: `#9200`
- Oracle: the app spec `#9200` (every Gym and Insights feature is listed with a one-line description, whether the plan includes it, whether it is on, and which features it needs). The list is that spec's feature set, not the page's own catalogue copy.
- Steps:
  1. Given an owner whose plan includes every feature
  2. When they open the features page
- Expected results:
  - Then every Gym and Insights feature is listed
  - And each row shows whether the plan includes it, whether it is on, and what it needs

Test design: UI · @acceptance @local-sign-in · entitlements for every feature · not mocked · feature-settings seed from slice S1

#### owner should see only the simple gym after applying Essentials

- Covers: `#9201`
- Oracle: the app spec `#9201` and FR-005 (Essentials is members, plans, timetable, attendance, belt tracking and the dashboard). Anything else in that list is absent.
- Steps:
  1. Given an owner whose plan includes every feature
  2. When they apply Essentials and confirm the change list
- Expected results:
  - Then staff menus offer members, plans, the timetable, attendance, belts and the dashboard
  - And booking, point of sale and the Insights features other than the dashboard are absent

Test design: UI · @acceptance @local-sign-in · a second organisation or a setting this test applies and restores · not mocked · feature-settings seed from slice S1

#### owner should be told a feature is not in the organisation's plan

- Covers: `#9202`
- Oracle: the entitlement for this scenario (the feature is not in the plan) and the app spec `#9202` (the owner is told the feature is not included in this organisation's plan, and the setting does not change). This slice has no named sellable plan.
- Steps:
  1. Given a plan that does not include Booking
  2. When the owner tries to switch Booking on
- Expected results:
  - Then they are told Booking is not included in this organisation's plan
  - And Booking stays off

Test design: UI · @acceptance @local-sign-in · entitlement without Booking · not mocked · feature-settings seed from slice S1

#### owner should be offered the feature a new one needs

- Covers: `#9203`
- Oracle: the app spec `#9203` and FR-004 (Revenue forecasting needs Billing). The offer names Billing.
- Steps:
  1. Given Billing is off and Revenue forecasting is entitled
  2. When the owner switches Revenue forecasting on
- Expected results:
  - Then they are offered Billing as well
  - And Revenue forecasting stays off until Billing is on

Test design: UI · @acceptance @local-sign-in · both features entitled, Billing off · not mocked · feature-settings seed from slice S1

#### owner should see what stops before switching a feature off

- Covers: `#9204`
- Oracle: the live obligation this scenario creates (a future booking) and the app spec `#9204` (the owner sees what stops and what is kept, and must confirm; the data is kept).
- Steps:
  1. Given Booking is on and a member has a future booking
  2. When the owner switches Booking off
- Expected results:
  - Then they are shown that future bookings will stop and that the bookings are kept
  - And Booking stays on until they confirm

Test design: UI · @acceptance @local-sign-in · a future booking created in the test · not mocked · feature-settings seed from slice S1. Booking shipped with slice S7 (gym `#9240`), so the future booking can be created.

#### coach should be refused the features page

- Covers: `#9205`
- Oracle: the app spec `#9205` (only owners switch features). A coach is refused. The same refusal for a manager and for front desk is the app repo's role test.
- Steps:
  1. Given a coach is signed in
  2. When they open the features page
- Expected results:
  - Then the page is refused
  - And the features menu entry is absent

Test design: UI · @acceptance @local-sign-in · seeded coach login · not mocked · feature-settings seed from slice S1

#### member should book only at a location where booking is on

- Covers: `#9206`
- Oracle: the owner setting for this scenario (Booking on at Dublin only) and the app spec `#9206` (Dublin classes can be booked; other locations are shown without booking).
- Steps:
  1. Given Booking is on only at the Dublin location
  2. When a member opens the timetable
- Expected results:
  - Then Dublin classes can be booked
  - And classes at the other location are shown with no booking

Test design: UI · @acceptance · two locations and the Booking setting created in the test · not mocked · feature-settings seed from slice S1. Booking shipped with slice S7 (gym `#9240`).

#### owner should open the features page when competitions and the shop are both off

- Covers: `#9200`
- Oracle: the app spec `#9200` (the features page is there while Competitions and Merch are off). The unavailable page is `#9163`. Not a calculation shared with the app.
- Steps:
  1. Given competitions and the shop are both switched off
  2. And the owner is signed in
  3. When the owner opens the features page
- Expected results:
  - Then the features page is shown
  - And it does not say the site is unavailable
- Why: an owner who is sent to the unavailable page cannot switch the gym on, and the catalogue scenario runs with both switches on.

Test design: UI · @acceptance @local-sign-in · `SEEDED_OWNER_LOGIN` · not mocked · `featureFlagOverrides` with Competitions and Merch off, not the default pin. Open the features page by its address. Do not expect the header Admin link: it stays hidden while both are off. Do not change a feature.

## Held for a product decision

- A sign-up payment goes to the competition's location account less the fee (`#9121`) · Answered in part (app spec 007 slice 6, 2026-12-12): the owner tab is Payments; the `#9120` journeys above stop at Stripe's onboarding page. `#9121` still needs a payment the suite cannot complete (`competitions.md` F26) and a connected test account the seed cannot hold, so the app's T2 `ConnectedSignUpIT` owns it. Question left: is a T6 check wanted once the stack can hold a connected test account? · Asked: 2026-12-12 · Owner: Ian
- Owner, manager and coach each open the sales figures (`#9124`) · Question: on 2026-12-12 the coach has no Dashboard tab (as the spec says), but `manager@bjjeire.test` (location `bbbb…`) sees the same sales totals (the Dashboard tab then, Sales since spec 010 slice S5) as the owner (2 paid orders, €63.00, same best sellers). Is the manager's scoping to their own location not yet built, or are all seeded orders at the manager's location? A block needs a seeded order at a second location, which the seed does not hold · Answered (app spec 007 slice 6, 2026-12-12): the scoping is built (slice 5's location filter; app T2 `StaffScopeIT`); every seeded order is at `bbbb…`, the manager's location, so equal totals are right. The coach half is the scenario above. Still held: the manager's own-location check needs a seeded paid order at `cccc…` in the app's test dataset · Asked: 2026-12-12 · Owner: Ian
- `owner should be able to switch a feature the plan includes` · Question: on the local stack (2026-12-14) every Gym and Insights feature is on for every location, marked included in the plan, and also marked read-only until the plan includes it again. The API list agrees: included, and a read-only date about 30 days ahead. The app spec says BJJ Éire's plan includes every feature, nothing is on until the owner switches it, and the read-only window starts only when the plan drops a feature that is still on. The test seed `seeder/data-test/feature-settings/essentials.json` stores four features on and no window. Is the local database stale from a start when the plan was empty, or is this the behaviour? The planned write scenarios (`#9201` to `#9204`) stay as written; do not implement them until this is answered. · Asked: 2026-12-14 · Owner: Ian
- Features page while competitions and the shop are both off, the Overview tab · Question: the features page is specified to open in that case, but the admin tab bar always offers Overview, and Overview is specified to become the unavailable page when both are off. Should Overview be absent there, or is leaving for the unavailable page acceptable? Not observed with the switches off (the planner's browser had them pinned on). · Asked: 2026-12-14 · Owner: Ian
- `coach should see sign-ups without athletes' contact details` · Question: the seeded coach works only at New York Open, and every seeded competition and sign-up is at the BJJ Éire location, so the coach reaches none of them. A test may not move a seeded competition or create a sign-up. Will the app's test dataset add a confirmed sign-up at New York Open, or put the coach at both locations? · Asked: 2026-12-30 · Owner: Ian
- `owner should invite a staff member who signs in with the mailed link and registers a passkey` and `visitor should be answered the same way for any email when asking for a sign-in link` · Question: with local sign-in on (local and docker), the staff sign-in page shows only the local email field, with no passkey button and no emailed-link form. Neither block can be driven as written. Is there to be a stack with local sign-in off, or should the first be narrowed to the invitation link alone and the second left to the app repo? · Asked: 2026-12-30 · Owner: Ian

## Rejected

- Every retired path (`/gyms`, `/events/:id`, `/stores`, deeper paths) redirects to the closure page · T4 · `#9002` · `src/bjjeire-app` route test for `/gyms/*`, `/events/*`, `/stores/*` · Why not T6: one journey per retired area already proves the redirect through the real stack; the route table is mechanics
- Stale `/shop` query keeps non-directory params such as a campaign tag and drops `search` and `page` · T4 · `#9009` · Shop route test · Why not T6: query-string mechanics; the visitor journey follows one old search link
- Nav and closure-page links per flag combination (competitions off, merch off, both off, `/` lands on `/unavailable`) · T4 · `#9001`, `#9008`, `#9010`, `#9163` · navigation and `/directory-closed` page tests · Why not T6: this stack has one flag set; every combination belongs to the app
- Retired API routes answer 410 `urn:bjjeire:directory-closed` on every method, with and without a token · T2 · `#9004` · `RetiredDirectoryIT` · Why not T6: no visitor sees it, and the app repo owns it
- Switch list omits the six directory flags · T2 · `#9011` · `FeatureFlagIT` · Why not T6: API contract check, owned by the app
- `GET /competition/academies?q=` limits to ten, names only, never a private-profile name, case and accent matching · T2 · `#9013` · academies suggestion IT · Why not T6: query rules; the UI scenario proves one suggestion
- Directory gym id on a profile or organiser merge gets 400 `ACADEMY_GYM_RETIRED`; organiser typed target accepted · T1/T2 · `#9013`, `#9014` · account and organiser validators · Why not T6: invalid-value matrix
- Team key ignores case, spacing and accents; migration of saved academies (including each medallist's academy on a finished leaderboard staying unchanged) · T2 · `#9012` · academy migration IT in bjj-platform · Why not T6: the seed already stores the migrated academy shape, so no seeded journey can prove the migration; the competitions leaderboard scenarios cover how academies render
- Each theme's contrast on the closure page · T4 · `#9010` · `/directory-closed` page test · Why not T6: one axe scenario covers dark and light
- Closing a location that still has a competition to come, or a paid order not yet sent · T2 · `#9112` · `LocationIT` · Why not T6: the refusal is a data rule with seeded edge states; the locations page proves an owner can add a location
- A manager or front desk is refused Payments · T4 · `#9120` · `src/bjjeire-app` `pages/__tests__/admin-roles.integration.test.tsx` (the role's tabs) and T2 `staff/StaffRoleIT` · Why not T6: the coach journey already proves one role that is not the owner is refused the payment settings
- Switching between a central account and one account per location · T2 · `#9125` · `organisation/PaymentSettingsIT` and `registration/ConnectedSignUpIT`; T4 the confirmation on the payments page · Why not T6: the owner's fee and connect journey is the visitor check; the switch is a data rule the app owns
- Order and sign-up mails, and Stripe's return address, use the organisation · T2 · `#9140` · `OrganisationBrandingIT` · Why not T6: the header, title and footer are the visitor journey; this suite does not open a mail
- A repeated location name, or a country, time zone or currency the location cannot use · T1 · `#9110` · location validators and `LocationIT` · Why not T6: the owner adding one valid location is the journey; the refusal matrix is the app's
- A role change or removal applies within a minute, and an owner's support grant · T2 · `#9105`, `#9106` · `staff/StaffManagementIT` · Why not T6: they need a moving clock or an operator grant this suite does not hold
- The features page's catalogue, Essentials preview and dependency offer while competitions and the shop are off · T4 · `#9200`, `#9201`, `#9203` · `pages/__tests__/admin-features-page.integration.test.tsx` (`renderAdminRoute` with both flags off) · Why not T6: that page test already opens the real routes with both off; the new journey only proves the running app does not send the owner to the unavailable page
- A scheduled job takes effect once when several copies of the app run · T2 · `#9150` · `HoldSweepLockIT` in `src/bjjeire-api` · Why not T6: this stack runs one copy, and no visitor sees which copy did the work
- A changed sign-up or order is returned by the next admin and account read, never from the cache · T2 · `#9151` · `FreshPrivateReadIT` and `FreshOrderReadIT` · Why not T6: staleness needs several copies to show reliably
- Logs, metrics and traces carry the organisation's slug · T2 · `#9152` · `TenantObservabilityIT` · Why not T6: operator signals, not visitor behaviour
- A product's price label names its selling location's currency · T4 · `#9113` · `src/bjjeire-app` `pages/__tests__/admin-shop-products.integration.test.tsx` · Why not T6: the competition journey already proves that the chosen location sets the currency
- The owner is told when Stripe refuses, or cannot be reached, while connecting an account · T4 · `#9120` · `pages/__tests__/admin-payments-page.integration.test.tsx` · Why not T6: the running stack cannot make Stripe refuse, and T1 and T2 own the two answers

## Constraints

- **Flags.** Amended by app spec 007 slice 1: the competitions module follows `Competitions` (`FEATURE_COMPETITIONS`) and Shop follows `Merch`. The directory flags (`Gyms`, `BjjEvents`, `Stores`, `GymsMap`, `EventsMap`) no longer exist. The wire key `Competitions` names the module, so the fixtures keep it and pin it off for shared chrome. Remove the directory-only keys from the flag fixtures in the coordinated pull request.
- **Staff sign-in (app spec 007 slice 5).** `POST /api/v1/local-sign-in` now returns a staff session `{ accessToken, expiresAt, staff }` and sets the `bjj_staff_refresh` cookie (path `/api/v1/staff/session`); with `{ "email" }` it signs in that staff login. The bearer still works for API specs. The SPA no longer reads an organiser session from `sessionStorage`: it keeps the token in memory and restores it through the refresh cookie, so UI specs sign in through the staff sign-in page (local email field) or carry the cookie in the browser context. `src/api/support/local-sign-in.ts` and the `organiser`, `manager` and `frontDesk` fixtures do this.
- **Zod.** The published contract drops the directory paths, `academy.gymId` and `targetGymId`, and adds
  `GET /api/v1/competition/academies`. Spec 007 slice 4 adds the organisation and location routes and requires
  `locationId` on competition and product writes. Regenerate the schemas from the new contract.

## Findings

- **F1 (open)**: the features page tells the owner that every Gym and Insights feature is included in the plan and, on the same row, that it is read-only until the plan includes it again. Every one of those features is on for every location. The app spec says the plan includes them, they stay off until the owner switches them on, and the read-only window starts only after the plan drops a feature that is still on. The test seed stores four features on and no window. Seen on the local stack on 2026-12-14, signed in as the seeded owner. The planned write scenarios stay as written. Not seen on 2026-12-30: each feature read "Included in your plan" and "On for every location", with no read-only line (seeded owner, nothing changed).
- **F2 (open, environment)**: on the local stack on 2026-12-30 the central payment account reads "Connected", while the test seed connects no account. The two `#9120` blocks expect it not connected and offer to connect it, so neither holds on this database until it is reseeded.
