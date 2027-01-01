# Acceptance spec: Insights

**App spec**: `bjjeire-java/specs/features/insights.md` for the dashboard (slice S5), reports and attendance analytics (slice S10) and the revenue forecast (slice S11); later slices in `bjjeire-java/specs/010-gym-management-insights/spec.md` (overlay: `bjjeire-java/specs/stc/insights/spec.md`)
**Requirements**: `bjjeire/requirements` · platform epic, spec 010 Insights module (`#9280`–`#9324`. Provisional: the epic and issues do not exist yet)
**Slice**: `tests/features/insights/` · `src/ui/pages/insights/` · `src/api/features/insights/`
**Seeded**: nothing of its own. The dashboard reads the gym's seeded members, plans and classes (`gym.md`). Figures are checked against the records the scenario creates, before and after, not against a formula copied from the app, because the environment may hold other records
**Agent seed**: `tests/agents/seed.spec.ts`
**Status**: partly covered; what is left is Held · **Written**: 2026-12-13 · **Updated**: 2026-12-31

Owners and managers see where the gym stands. Coaches see attendance and member health, and no money. Every figure comes from the organisation's own records. Agents (`#9330`–`#9333`) are planned in `gym.md`. Rules the app repo owns at a lower tier are under Rejected.

## Coverage

| Criterion | Owned by                                         |
| --------- | ------------------------------------------------ |
| `#9280`   | 1, 2, 6. Members drifting is Held                |
| `#9281`   | 2, 3                                             |
| `#9282`   | 4, 5                                             |
| `#9283`   | Held                                             |
| `#9290`   | 7                                                |
| `#9291`   | 8 (the export). The scheduled email is Rejected  |
| `#9292`   | Held                                             |
| `#9293`   | 9. The question to an agent is Held              |
| `#9300`   | 10                                               |
| `#9301`   | 11                                               |
| `#9302`   | App repo (T2 suggestions). Rejected below        |
| `#9310`   | 12                                               |
| `#9311`   | 13                                               |
| `#9312`   | App repo (T2 what-if). Rejected below            |
| `#9313`   | App repo (T2 explanation). Rejected below        |
| `#9320`   | Held                                             |
| `#9321`   | Held                                             |
| `#9322`   | App repo (T1 under-18 exclusion). Rejected below |
| `#9323`   | App repo (T2 look-back). Rejected below          |
| `#9324`   | 14 (the notice). Opting out is Held              |

## Scenarios

### UI

- UI-1 · owner should see where the gym stands today · #9280
- UI-2 · front desk should see a check-in on the dashboard as soon as it is recorded · #9280, #9281
- UI-3 · owner should see the people behind a dashboard figure · #9281
- UI-4 · manager should see only their own locations on the dashboard · #9282
- UI-5 · coach should see no money on the dashboard · #9282
- UI-6 · owner should see revenue this month once Billing is on · #9280
- UI-7 · owner should see the revenue report for a chosen period · #9290
- UI-8 · owner should receive a spreadsheet of a report · #9291
- UI-9 · coach should not be able to open reports · #9293
- UI-10 · owner should see which hours are busiest · #9300
- UI-11 · owner should see which classes fill · #9301
- UI-12 · owner should see expected revenue to the financial year end · #9310
- UI-13 · owner should be told the forecast is uncertain when history is short · #9311
- UI-14 · member should be told about health labels when they join · #9324

Titles 6 and 7 are tagged `@billing-off` and run only with `npm run test:billing-off`. Each block under Planned without a title here is work for `/cover-spec insights`, and a title is listed only in the change that adds its test.

## Constraints

- An Insights feature is on or off for the whole organisation.
- A coach or front-desk login sees no money.
- A figure that belongs to a feature that is off is absent, and the page still opens.
- Under-18s and members who opted out are not labelled. That exclusion is proved in the app repo.
- These scenarios open the Insights pages. They are not the shop's sales dashboard.

## Planned

### Dashboard (`#9280`–`#9283`)

The dashboard is the admin area's Dashboard tab, `/admin/dashboard`, shown while the `Dashboard` feature is on, to every staff role (app spec slice S5). `GET /api/v1/dashboard/admin` answers the figures; `GET /api/v1/dashboard/admin/figure/{key}` answers the records behind one. Figures are cards, each a button named "Show the records behind {figure}": "Classes today", "Check-ins today", "Active members", "New members this week", "Trials this week", and with Billing on "Revenue this month" (with "Last month: {amount}") and "Failed payments this month". Test ids: `insights-dashboard`, `insights-figure`, `insights-figure-value`, `insights-sessions`, `insights-session-row`, `insights-checkin-trend`, `insights-drilldown`, `insights-drilldown-row`, `insights-nothing-on`. "Today" and "this week" are the location's day in `Europe/Dublin`. With Member insights on (slice S12), an owner, a manager or a coach also sees "Members drifting"; the front desk does not. While `Dashboard` is off and merch is on, `/admin/dashboard` leads to the shop's sales dashboard at `/admin/shop/dashboard` (`shop.md`).

#### UI-1 · owner should see where the gym stands today

- Covers: `#9280`
- Oracle: the members, classes and trials this scenario creates for today and this week, and the app spec `#9280` (the dashboard shows today's classes, active members, new members and trials). Counts are the size of those records.
- Steps:
  1. Given the owner is signed in
  2. When they open the dashboard
- Expected results:
  - Then today's classes are listed with who is booked or checked in
  - And the active-member count matches the members created for this gym
  - And new members and trials this week are shown

Test design: UI · @acceptance @local-sign-in · members and a class created in the test · not mocked. The owner sees every location, where parallel tests add and erase members, so a before-and-after difference is not stable. The test finds the created members by name behind the figure, and checks that the list's count equals the figure.

#### UI-2 · front desk should see a check-in on the dashboard as soon as it is recorded

- Covers: `#9280`, `#9281`
- Oracle: the one check-in this scenario records, and the app spec `#9280` and `#9281` (check-ins today, the class's checked-in count and the last day of the seven-day chart all count the same records). The expected values are each read before the check-in plus one.
- Steps:
  1. Given Attendance is on and a class runs today
  2. And the front desk has the dashboard open
  3. When a member is marked on that class's roll
  4. And the front desk reloads the dashboard
- Expected results:
  - Then "Check-ins today" has grown by one
  - And that class's "Checked in" count has grown by one
  - And today's bar in "Check-ins, last 7 days" has grown by one
  - And opening "Check-ins today" lists the member

Test design: UI · @acceptance @local-sign-in · a member and a session for today created in the test, front-desk login · not mocked. The chart's table (`insights-checkin-trend`, caption "Check-ins on each of the last 7 days") holds the numbers; read its last row rather than measuring bars. The rollup behind the chart is written after the check-in commits, so poll the reload for a few seconds.

#### UI-6 · owner should see revenue this month once Billing is on

- Covers: `#9280`
- Oracle: the cash payment this scenario records, and the app spec `#9280` (revenue this month and failed payments appear when Billing is on). The expected revenue is the figure read before the payment plus the payment's amount.
- Steps:
  1. Given Billing is off and the owner records a cash payment for a new member
  2. And the owner switches Billing on
  3. When the owner opens the dashboard
- Expected results:
  - Then "Revenue this month" has grown by the payment's amount, with last month beside it
  - And "Failed payments this month" is shown

Test design: UI · @acceptance @local-sign-in · @gym-extras-on @billing-off · a member on a plan and a cash payment created in the test, at a new location with Billing off there only; the staff API switches Billing back on for every location · not mocked. Nothing else runs in that project, so the difference is exact. Members drifting join this scenario in slice S12; the dashboard shows no drifting figure before then.

#### UI-3 · owner should see the people behind a dashboard figure

- Covers: `#9281`
- Oracle: the same members the dashboard count was taken from. The app spec `#9281` says the list and the figure match. The expected count is the number of those records.
- Steps:
  1. Given the dashboard shows an active-member count
  2. When the owner opens that figure
- Expected results:
  - Then the listed members are the ones in that count
  - And the list count equals the figure

Test design: UI · @acceptance @local-sign-in · the members from the dashboard scenario's pattern, created in this test · not mocked. The list is `insights-drilldown`, its rows `insights-drilldown-row`, and its count reads "{count} records"; find the created members by their unique names and compare the count with `insights-figure-value` on the same card.

#### UI-4 · manager should see only their own locations on the dashboard

- Covers: `#9282`
- Oracle: the locations on the manager's login, and the app spec `#9282` (a manager sees only those locations). Not a calculation shared with the app.
- Steps:
  1. Given a manager scoped to one location
  2. And another location has its own members
  3. When they open the dashboard
- Expected results:
  - Then the figures cover only their location

Test design: UI · @acceptance @local-sign-in · two locations and a scoped manager created in the test · not mocked. Open each figure's list and check every row belongs to the manager's location.

#### UI-5 · coach should see no money on the dashboard

- Covers: `#9282`
- Oracle: the app spec `#9282` (a coach and front desk see no money figures). Not a calculation shared with the app.
- Steps:
  1. Given Billing is on and there is revenue to report
  2. When a coach opens the dashboard
- Expected results:
  - Then no revenue or failed-payment figure is shown

Test design: UI · @acceptance @local-sign-in · @gym-extras-on · coach login and a cash till sale created in the test, at a new location · not mocked. The owner's revenue there is read first, so there is money the coach is not shown. Billing stays on.

#### UI-15 · owner should see the dashboard without a switched-off feature's figures

- Covers: `#9283`
- Oracle: the owner setting for this scenario (Billing off), and the app spec `#9283` (figures of a feature that is off are left out, and the page still opens). Not a calculation shared with the app.
- Steps:
  1. Given Billing is off
  2. When the owner opens the dashboard
- Expected results:
  - Then the dashboard opens
  - And no revenue figure is shown

Test design: UI · @acceptance @local-sign-in · Billing left off · not mocked

#### UI-16 · coach should see members drifting on the dashboard and the front desk should not

- Covers: `#9280`
- Oracle: the adult member this scenario makes drift, and the app spec `#9280` with slice S12 (members drifting counts members labelled drifting at the caller's locations, shown only to roles that may see member insights). The expected value is the figure read before the calculation plus one.
- Steps:
  1. Given Dashboard and Member insights are on
  2. And an adult member's recent attendance has fallen off their usual, and the next calculation has run
  3. When a coach opens the dashboard
- Expected results:
  - Then "Members drifting" is one more than before, and its records include that member
  - And when the front desk opens the dashboard, there is no "Members drifting"

Test design: UI · @acceptance @local-sign-in · member and attendance created in the test · not mocked · needs the member health run to have run (see Member insights)

### Reporting (`#9290`–`#9293`)

Reports are the admin area's Reports tab, `/admin/reports`, shown while the `Reporting` feature is on, to owners and managers only (app spec slice S10). A coach or front desk login has no tab, and the page says "Not allowed". `GET /api/v1/report/admin/{report}` answers `revenue`, `retention` or `attendance` for `from`, `to` (at most 366 days) and any `locationId`; `GET /api/v1/report/admin/drilldown` answers the records behind one row; `GET /api/v1/report/admin/{report}/export` answers the CSV (UTF-8 with a byte-order mark, header `metric,dimension,key,label,value,count,base,currency`). The page has report buttons "Revenue", "Retention" and "Attendance" (Revenue only with Billing on), "From", "To" and "Location" fields (last full month by default), "Split revenue by" (Location, Plan, Item, Payment method), a table whose records column has buttons named "Show the records behind {figure}, {part}", and "Export to a spreadsheet". Revenue rows start with a total per currency ("Total (EUR)"). Scheduled emails are a form under the report: "Name", "How often", the day, and "Send to" (an owner chooses among active owners and managers; a manager sends only to themselves), then "Save schedule". Test ids: `insights-reports`, `insights-report-table`, `insights-report-row`, `insights-report-drilldown`, `insights-report-drilldown-row`, `insights-report-export`, `insights-schedules`, `insights-schedule-row`, `insights-schedule-form`.

#### UI-7 · owner should see the revenue report for a chosen period

- Covers: `#9290`
- Oracle: the payments this scenario records in that period, and the app spec `#9290` (revenue can be read by plan, location, item and payment method). The total is the sum of those payment records.
- Steps:
  1. Given Reporting is on
  2. And payments exist for one plan at one location this month
  3. When the owner opens the revenue report for this month
- Expected results:
  - Then the revenue shown equals those payments
  - And it is broken down by that plan and location

Test design: UI · @acceptance @local-sign-in @gym-extras-on @billing-off · two cash payments on one plan at a new location, taken by hand while Billing is off there. A till sale will not do: the report puts it under "Not a plan" · not mocked · insights seed from slice S10

#### UI-8 · owner should receive a spreadsheet of a report

- Covers: `#9291`
- Oracle: the same report the owner is looking at. The app spec `#9291` says the file holds only what that person may see. The rows match the report on screen.
- Steps:
  1. Given the owner is looking at a revenue report for their locations
  2. When they export it
- Expected results:
  - Then they receive a spreadsheet
  - And its rows match the report they were shown

Test design: UI · @acceptance @local-sign-in @gym-extras-on · a cash till sale at a new location · not mocked · insights seed from slice S10

#### UI-17 · owner should see a report's figure when they ask in plain language

- Covers: `#9292`
- Oracle: the fixed revenue report for the same period and locations. The app spec `#9292` says the answer's figure equals that report and is never estimated. The expected figure is the report's, not the model's.
- Steps:
  1. Given the Reporting agent is on
  2. And a revenue report exists for this month
  3. When the owner asks how much the gym took this month
- Expected results:
  - Then the answer shows the same figure as the revenue report
  - And it names the period and the locations

Test design: UI · @acceptance @local-sign-in · payments created in the test · not mocked · insights seed from slice S13. Needs the AI foundation (sub-record 012)

#### UI-18 · coach should be told a revenue question is outside their role

- Covers: `#9293`
- Oracle: the app spec `#9293` (a coach who asks about revenue is told it is outside their role, and is given nothing). Not a calculation shared with the app.
- Steps:
  1. Given Reporting is on
  2. When a coach asks how much the gym took this month
- Expected results:
  - Then they are told the question is outside their role
  - And no revenue figure is shown

Test design: UI · @acceptance @local-sign-in · coach login · not mocked · insights seed from slice S10

#### UI-9 · coach should not be able to open reports

- Covers: `#9293`
- Oracle: the app spec `#9293` as built in slice S10 (coach and front desk get no reports; `GET /api/v1/report/admin/revenue` refuses them with 403 `reason` `role`). Not a calculation shared with the app.
- Steps:
  1. Given Reporting is on
  2. And a coach is signed in
  3. When they open `/admin/reports`
- Expected results:
  - Then the page says "Not allowed"
  - And there is no Reports tab
  - And no revenue figure is shown

Test design: UI · @acceptance @local-sign-in @gym-extras-on · coach login at a new location that has revenue · not mocked

### Attendance analytics (`#9300`, `#9301`)

Attendance patterns are the admin area's "Attendance patterns" tab, `/admin/attendance-analytics`, shown while the `AttendanceAnalytics` feature is on (it needs `Attendance`), to owners and managers only. `GET /api/v1/attendance-analytics/admin/peak-hours` answers check-ins by weekday and hour in each location's time zone, and by month; `GET /api/v1/attendance-analytics/admin/classes` answers each class's average fill for `below` and `fills` levels (25 and 80 by default). Each location has a heatmap table named "Check-ins by weekday and hour at {location}", each cell holding its count, a line "Busiest: {weekday} at {HH:00}, {count} check-ins.", and a "Check-ins by month" table. Class fill is a table with "Average fill" (against the session's capacity, else the class's, else its usual size, shown "of usual size"), "By week" and a status word: "Fills", "Runs under" or "In between". Test ids: `insights-analytics`, `insights-peak-hours`, `insights-peak-busiest`, `insights-class-fill`, `insights-class-fill-row`.

#### UI-10 · owner should see which hours are busiest

- Covers: `#9300`
- Oracle: the attendance this scenario records by hour and weekday, and the app spec `#9300` (the page shows attendance by hour and weekday for each location). The busiest hour is the one with the most of those records.
- Steps:
  1. Given Attendance analytics is on
  2. And one hour has more check-ins than the others
  3. When the owner opens attendance analytics
- Expected results:
  - Then that hour is shown as the busiest
  - And the counts are by weekday for the location

Test design: UI · @acceptance @local-sign-in @gym-extras-on · two classes today at a new location, at 00:00 and 01:00, with different numbers checked in. A check-in cannot be in the future, so it needs to be after 01:05 in Dublin · not mocked · insights seed from slice S10

#### UI-11 · owner should see which classes fill

- Covers: `#9301`
- Oracle: the class capacities and the check-ins this scenario records (bookings do not count toward fill). The app spec `#9301` says each class shows its average fill. Fill is attendances divided by capacity, from those records.
- Steps:
  1. Given classes with a capacity, some full and some quiet
  2. When the owner views class trends
- Expected results:
  - Then each class shows its average fill
  - And the full classes are distinguished from the quiet ones

Test design: UI · @acceptance @local-sign-in @gym-extras-on · classes and attendance created in the test at a new location, as in the busiest-hours scenario · not mocked · insights seed from slice S10

### Revenue forecasting (`#9310`, `#9311`)

The forecast is the admin area's "Forecast" tab, `/admin/forecast`, shown while the `RevenueForecasting` feature is on (it needs `Billing`), to owners and managers only. `GET /api/v1/forecast/admin` answers each month from this month to the financial year end, with `expected`, `low` and `high` in minor units, and `uncertain` with `reasons` `historyShort` under three months of billing. The year end is 31 December until the owner sets another with `PUT /api/v1/organisation/admin/financial-year-end` (the "Financial year end" form on the same page, owner only). The page says "To the financial year end, {date}." and shows, per currency, a chart and a table "Expected revenue each month in {currency}" with "Month", "Expected", "Range" ("{low} to {high}") rows. "What it is based on" lists the memberships renewing on their own schedule, the monthly cancellation rate and members joining a month. Under three months it says "This forecast is uncertain: there are fewer than three months of billing history, so it counts scheduled renewals only, with no cancellations, joiners or class packs." Test ids: `admin-tab-forecast`, `insights-forecast`, `insights-forecast-row`, `insights-forecast-basis`, `insights-forecast-uncertain`, `insights-forecast-new-location`, `insights-forecast-what-if`, `insights-forecast-year-end`.

#### UI-12 · owner should see expected revenue to the financial year end

- Covers: `#9310`
- Oracle: the membership schedules this scenario creates and the financial year end the owner set. The app spec `#9310` says each month to that date is shown, with a low and a high. The months shown run to that date. The range itself is the app's forecast, so this journey checks the months and the basis, not the percentile arithmetic (that stays T1).
- Steps:
  1. Given Revenue forecasting and Billing are on
  2. And the financial year ends on 31 December
  3. When the owner opens the forecast
- Expected results:
  - Then each month to 31 December is shown
  - And each month shows a low and a high around its expected figure
  - And the page says the forecast is based on the memberships renewing

Test design: UI · @acceptance @local-sign-in @gym-extras-on · one monthly membership at a new location, which the page shows under New locations. The year end is one shared setting, so the test only reads it. In December the months run to the end of the next year (app spec) · not mocked · insights seed from slice S11

#### UI-13 · owner should be told the forecast is uncertain when history is short

- Covers: `#9311`
- Oracle: the billing history this scenario creates (under three months), and the app spec `#9311` (the forecast is marked uncertain and uses scheduled renewals only). Not a calculation shared with the app.
- Steps:
  1. Given less than three months of billing history
  2. When the owner opens the forecast
- Expected results:
  - Then they are told the forecast is uncertain
  - And the reason is the short history
  - And the forecast is built from scheduled renewals only

Test design: UI · @acceptance @local-sign-in @gym-extras-on · one monthly membership at a new location with no billing history · not mocked · insights seed from slice S11

### Member insights (`#9320`, `#9321`, `#9324`)

Member insights is the admin area's Member insights tab, `/admin/member-insights`, shown while the `MemberInsights` feature is on, to an owner, a manager or a coach; the front desk gets "not allowed" (app spec slice S12). `GET /api/v1/member-insights/admin` answers the labels; `GET /api/v1/member-insights/admin/member/{memberId}` answers one member's view. The page opens on drifting members; filter buttons are named "Drifting ({count})", "Thriving ({count})", "Steady ({count})", "Opted out ({count})" and "Everyone". Each member's name is a button "Show {name}". The attendance reason reads "Attending {n} a week, down from a usual {m}". The member's view shows the label, the reasons, "Over the last 26 weeks", and for a drifting member a read-only text box labelled "Drafted message" with a "Copy message" button and "Nothing is sent from here."; there is no send button. Test ids: `insights-member-insights`, `insights-member-health-row`, `insights-member-health`, `insights-member-insights-look-back`, `admin-tab-member-insights`. The join page shows the notice (`gym-insights-notice`) with a link "Open my settings" to `/m/settings`, where a signed-in member's checkbox "Leave me out of member insights" (`gym-settings`) sets `PUT /api/v1/me/insights-opt-out`. Labels are worked out by a nightly run (04:00 UTC); a journey that needs a fresh calculation runs against a stack whose `BJJPLATFORM_MEMBERHEALTH_SWEEPCRON` is set to run every minute (app config `bjj-platform.member-health.sweep-cron`), and waits for the page's "Worked out on {date}." to change. Members under 18 are never labelled, nor is a member with no date of birth whom someone else pays for, so every member these journeys create is an adult with a date of birth. Only members holding a live membership (trial, active, frozen, past due or cancelling) are labelled, so each member also needs a membership.

#### UI-19 · coach should see who is thriving and who is drifting

- Covers: `#9320`
- Oracle: the attendance pattern this scenario records against each member's own usual attendance, and the app spec `#9320` (labels are thriving, steady or drifting, each with reasons). The drifting member is the one whose recent attendance fell off that usual. The label rule's arithmetic stays T1. This journey checks that the named member appears with a reason.
- Steps:
  1. Given Member insights is on
  2. And one adult member's recent attendance has fallen off their usual
  3. When a coach opens member insights
- Expected results:
  - Then that member is labelled drifting
  - And the reason names the drop in attendance

Test design: UI · @acceptance @local-sign-in · two adult members and their attendance created in the test · not mocked · insights seed from slice S12

#### UI-20 · coach should see a draft message that has not been sent

- Covers: `#9321`
- Oracle: the drifting member from this scenario, and the app spec `#9321` (a draft is shown and is sent only if a person sends it). The member's messages before the scenario are the oracle that nothing was sent.
- Steps:
  1. Given a drifting adult member
  2. When the coach opens them
- Expected results:
  - Then a draft personal message is shown
  - And the member has not been sent it

Test design: UI · @acceptance @local-sign-in · member created in the test · not mocked · insights seed from slice S12

#### UI-14 · member should be told about health labels when they join

- Covers: `#9324`
- Oracle: the organisation's privacy notice, and the app spec `#9324` (joining tells an adult that staff see a health label from attendance, bookings and payments). Not a calculation shared with the app.
- Steps:
  1. Given Member insights is on
  2. When an adult joins
- Expected results:
  - Then the privacy notice says staff see a health label from their attendance, bookings and payments

Test design: UI · @acceptance @gym-extras-on · the join page, where the notice stands above the form. Nothing is submitted · not mocked · insights seed from slice S12

#### UI-21 · member should be left out of health labels after opting out

- Covers: `#9324`
- Oracle: the member's opt-out, and the app spec `#9324` (from the next calculation they are left out, and staff see only that they opted out). Not a calculation shared with the app.
- Steps:
  1. Given an adult member who was labelled
  2. When they opt out of health labels
  3. And the next calculation has run
- Expected results:
  - Then staff no longer see a thriving, steady or drifting label for them
  - And staff see that the member opted out

Test design: UI · @acceptance · member created in the test · not mocked · insights seed from slice S12

## Held for a product decision

The financial year end defaults to 31 December unless the owner sets another (answered 2026-12-13). Found on 2026-12-31 against the local stack:

- `owner should see the dashboard without a switched-off feature's figures` (`#9283`) · Deferred: the owner's dashboard covers every location and offers no choice of one, so "no revenue figure" needs Billing off everywhere. Tests may switch it off only at a location they create. Decided 2026-12-31: left for now. When it is written, switching Billing off for the whole organisation belongs in a separate fixture of its own, outside the normal tests, not in the `billingOffLocation` fixture.
- `coach should see members drifting on the dashboard and the front desk should not` (`#9280`) · Blocked: the label comes from the member health run, which starts only on its schedule (04:00 UTC, `MemberHealthSweep`). No route starts it, so a member the test makes is not labelled while it runs. The same run blocks `coach should see who is thriving and who is drifting` (`#9320`), `coach should see a draft message that has not been sent` (`#9321`) and `member should be left out of health labels after opting out` (`#9324`). They need a way to start the run on a local stack, or a seeded drifting member.

- `owner should see a report's figure when they ask in plain language` (`#9292`) and `coach should be told a revenue question is outside their role` (`#9293`) · Blocked: there is nowhere to ask. Neither the site nor the API has the Reporting agent (slice S13) yet.

## Rejected

- A report emailed on a chosen day, in each recipient's own scope · T2 · `#9291` · report schedule IT · Why not T6: the export journey already shows the file. The send runs unattended
- Timetable suggestions from the attendance agent · T2 · `#9302` · suggestion IT · Why not T6: the suggestions are proposals the app repo checks, and AI quality tests are advisory
- A what-if leaves billing unchanged · T2 · `#9312` · `bjjeire-java/src/bjjeire-api/src/test/java/com/bjjeire/api/forecast/ForecastIT.java` (`shouldShowWhatIfsBesideTheBaseWithoutChangingBilling`) · Why not T6: proving the invoices are untouched is a database check
- An explanation of why the forecast moved · T2 · `#9313` · forecast explanation IT · Why not T6: the explanation may use only the forecast inputs, which the app repo asserts
- A member under 18 is never labelled · T1 · `#9322` · health exclusion unit test · Why not T6: the exclusion happens before any label is stored, so a visitor never sees the child on the list to begin with
- How many drifting members later cancelled · T2 · `#9323` · health look-back IT · Why not T6: the 90-day count is a query, not a journey
- An empty dashboard, a partial one, or a dashboard that fails to load · T4 · `#9280`, `#9283` · `src/bjjeire-app/src/pages/__tests__/admin-dashboard.integration.test.tsx` · Why not T6: research R14 puts those states in the app repo. Acceptance Coverage does not list them
- Every dashboard figure's list, including payments · T2 · `#9281` · `DashboardIT` (task T085) · Why not T6: opening the active-member figure is the journey. Each figure matching its list is the same query
- The seven-day chart is rebuilt from the records by the nightly sweep · T2 · `#9281` · `DashboardIT` (rollup rebuild) · Why not T6: the sweep runs at 03:30 UTC, unattended; the check-in journey shows the chart following a check-in
- A front-desk login sees no money on the dashboard · T2 · `#9282` · dashboard role IT (task T086) · Why not T6: the coach journey is the one a visitor proves. The role matrix is the app repo's
- The dashboard answers within three seconds for a very large organisation · T2 · `none` · dashboard performance IT (task T089, SC-005) · Why not T6: a timed query on a large fixture, not a visitor journey
- Retention, churn, length of membership, attendance, and revenue by item or payment method · T1, T2 · `#9290` · `bjjeire-java/src/bjjeire-api/src/test/java/com/bjjeire/api/metrics/MetricMathsTest.java`, `bjjeire-java/src/bjjeire-api/src/test/java/com/bjjeire/api/report/ReportIT.java` · Why not T6: the revenue report is the one journey. The other figures are the same catalogue rule
- A report figure equals the list behind it · T2 · `#9290` · report IT · Why not T6: the dashboard drill-down is the visitor journey. FR-081 for each report figure is the app repo's query check
- A spreadsheet keeps accented names · T2 · `#9291` · export IT · Why not T6: the export journey already matches the rows on screen. The file's byte-order mark is research R12
- How a plain-language answer is worded, including an ambiguous question · advisory · `#9292` · reporting-agent quality set · Why not T6: the journey already checks the figure equals the fixed report. Quality tests are advisory (research R14)
- A manager's report stays inside their locations, and a coach or front desk gets no money metrics from it · T2 · `#9293` · `bjjeire-java/src/bjjeire-api/src/test/java/com/bjjeire/api/report/ReportIT.java` (`shouldGiveCoachesAndFrontDeskNoReportsAndManagersOnlyTheirLocations`) · Why not T6: the dashboard shows location scope, and the coach question shows the refusal
- How busy hours move across months, and monthly compaction · T2 · `#9300` · `bjjeire-java/src/bjjeire-api/src/test/java/com/bjjeire/api/attendanceanalytics/AttendanceAnalyticsIT.java` · Why not T6: the busiest hour, with counts by weekday, is the journey. Attendance by coach is not built (app spec out of scope)
- The fill level an owner chooses for an under-full class · T1 · `#9301` · `bjjeire-java/src/bjjeire-api/src/test/java/com/bjjeire/api/metrics/MetricMathsTest.java` (`shouldMeasureFillAgainstPlacesAndJudgeItAgainstTheChosenLevels`) · Why not T6: full versus quiet is the journey. The threshold is the catalogue
- The forecast opened in the last month of the year shows the next year, and a new location is marked as having no history · T2 · `#9310` · `bjjeire-java/src/bjjeire-api/src/test/java/com/bjjeire/api/forecast/ForecastIT.java` (`shouldRunToTheOwnersFinancialYearEndAndShowTheNextYearMarkedInItsLastMonth`, `shouldShowALocationOpenedThisMonthSeparatelyWithNoHistory`) · Why not T6: the journey already checks the months run to the year end the owner set. The marks are forecast inputs
- Thriving and steady labels, and each reason code · T1 · `#9320` · health label unit test (task T192) · Why not T6: one drifting member with the attendance reason is the journey. The other labels are that rule's arithmetic
- Opting back in restores a health label · T2 · `#9324` · member insights IT (task T194) · Why not T6: the opt-out journey already shows the label is gone
- A member never sees their own health label · T2 · `#9324` · member insights IT · Why not T6: there is no member page for the label. Staff seeing it, the notice and the opt-out are the journeys
- A deleted member's attendance stays in the figures without their name · T2 · `none` · attendance retention IT · Why not T6: spec 010's edge case is a stored-record rule, not an Acceptance Coverage journey
- The forecast's range holds the actual revenue at least 80 % of the time · T1 · `#9310` · `bjjeire-java/src/bjjeire-api/src/test/java/com/bjjeire/api/forecast/ForecastMathsTest.java` (SC-006) · Why not T6: it needs months of real revenue against a seeded bootstrap. The journey checks the months and the basis
- The wrong role, location or switched-off flag on an Insights route · T2 · `none` · route refusal IT · Why not T6: research R14 owns that matrix. The visitor journeys already show a coach without money and a manager's own locations

## Findings

None.
