# Acceptance spec: Insights

**App spec**: `bjjeire-java/specs/010-gym-management-insights/spec.md` (living spec `bjjeire-java/specs/features/insights.md` starts in slice S5; overlay: `bjjeire-java/specs/stc/insights/spec.md`)
**Requirements**: `bjjeire/requirements` · platform epic, spec 010 Insights module (`#9280`–`#9324`. Provisional: the epic and issues do not exist yet)
**Slice**: `tests/features/insights/` · `src/ui/pages/insights/` · `src/api/features/insights/` (planned)
**Seeded**: none until slice S5. Figures are checked against the records the scenario creates, not against a formula copied from the app
**Agent seed**: `tests/agents/seed.spec.ts`
**Status**: planned · **Written**: 2026-12-13

Owners and managers see where the gym stands. Coaches see attendance and member health, and no money. Every figure comes from the organisation's own records. Agents (`#9330`–`#9333`) are planned in `gym.md`. Rules the app repo owns at a lower tier are under Rejected.

## Coverage

| Criterion | Owned by                                                    |
| --------- | ----------------------------------------------------------- |
| `#9280`   | Planned below                                               |
| `#9281`   | Planned below                                               |
| `#9282`   | Planned below                                               |
| `#9283`   | Planned below                                               |
| `#9290`   | Planned below                                               |
| `#9291`   | Planned below (the export). The scheduled email is Rejected |
| `#9292`   | Planned below                                               |
| `#9293`   | Planned below                                               |
| `#9300`   | Planned below                                               |
| `#9301`   | Planned below                                               |
| `#9302`   | App repo (T2 suggestions). Rejected below                   |
| `#9310`   | Planned below                                               |
| `#9311`   | Planned below                                               |
| `#9312`   | App repo (T2 what-if). Rejected below                       |
| `#9313`   | App repo (T2 explanation). Rejected below                   |
| `#9320`   | Planned below                                               |
| `#9321`   | Planned below                                               |
| `#9322`   | App repo (T1 under-18 exclusion). Rejected below            |
| `#9323`   | App repo (T2 look-back). Rejected below                     |
| `#9324`   | Planned below                                               |

## Scenarios

No numbered titles yet. Each block under Planned is work for `/cover-feature insights`, and a title is listed here only in the change that adds its test.

## Constraints

- An Insights feature is on or off for the whole organisation.
- A coach or front-desk login sees no money.
- A figure that belongs to a feature that is off is absent, and the page still opens.
- Under-18s and members who opted out are not labelled. That exclusion is proved in the app repo.
- These scenarios open the Insights pages. They are not the shop's sales dashboard.

## Planned

### Dashboard (`#9280`–`#9283`)

#### owner should see where the gym stands today

- Covers: `#9280`
- Oracle: the members, classes and trials this scenario creates for today and this week, and the app spec `#9280` (the dashboard shows today's classes, active members, new members and trials). Counts are the size of those records.
- Steps:
  1. Given the owner is signed in
  2. When they open the dashboard
- Expected results:
  - Then today's classes are listed with who is booked or checked in
  - And the active-member count matches the members created for this gym
  - And new members and trials this week are shown

Test design: UI · @acceptance @local-sign-in · members and a class created in the test · not mocked · insights seed from slice S5

#### owner should see revenue and who is drifting when those features are on

- Covers: `#9280`
- Oracle: the payments, failed charges and drifting member this scenario creates, and the app spec `#9280` (revenue and failed payments appear when Billing is on, and drifting members appear when Member insights is on). The counts are the size of those records.
- Steps:
  1. Given Billing and Member insights are on
  2. When the owner opens the dashboard
- Expected results:
  - Then revenue and failed payments are shown
  - And the drifting member is listed

Test design: UI · @acceptance @local-sign-in · a payment, a failed charge and a drifting adult created in the test · not mocked · insights seed from slice S5. The drifting label's rule is proved in slice S12. Until then the dashboard shows the label the health record already holds.

#### owner should see the people behind a dashboard figure

- Covers: `#9281`
- Oracle: the same members the dashboard count was taken from. The app spec `#9281` says the list and the figure match. The expected count is the number of those records.
- Steps:
  1. Given the dashboard shows an active-member count
  2. When the owner opens that figure
- Expected results:
  - Then the listed members are the ones in that count
  - And the list count equals the figure

Test design: UI · @acceptance @local-sign-in · the members from the dashboard scenario's pattern, created in this test · not mocked · insights seed from slice S5

#### manager should see only their own locations on the dashboard

- Covers: `#9282`
- Oracle: the locations on the manager's login, and the app spec `#9282` (a manager sees only those locations). Not a calculation shared with the app.
- Steps:
  1. Given a manager scoped to one location
  2. And another location has its own members
  3. When they open the dashboard
- Expected results:
  - Then the figures cover only their location

Test design: UI · @acceptance @local-sign-in · two locations and a scoped manager created in the test · not mocked · insights seed from slice S5

#### coach should see no money on the dashboard

- Covers: `#9282`
- Oracle: the app spec `#9282` (a coach and front desk see no money figures). Not a calculation shared with the app.
- Steps:
  1. Given Billing is on and there is revenue to report
  2. When a coach opens the dashboard
- Expected results:
  - Then no revenue or failed-payment figure is shown

Test design: UI · @acceptance @local-sign-in · coach login and a paid invoice created in the test · not mocked · insights seed from slice S5

#### owner should see the dashboard without a switched-off feature's figures

- Covers: `#9283`
- Oracle: the owner setting for this scenario (Billing off), and the app spec `#9283` (figures of a feature that is off are left out, and the page still opens). Not a calculation shared with the app.
- Steps:
  1. Given Billing is off
  2. When the owner opens the dashboard
- Expected results:
  - Then the dashboard opens
  - And no revenue figure is shown

Test design: UI · @acceptance @local-sign-in · Billing left off · not mocked · insights seed from slice S5

### Reporting (`#9290`–`#9293`)

#### owner should see the revenue report for a chosen period

- Covers: `#9290`
- Oracle: the payments this scenario records in that period, and the app spec `#9290` (revenue can be read by plan, location, item and payment method). The total is the sum of those payment records.
- Steps:
  1. Given Reporting is on
  2. And payments exist for one plan at one location this month
  3. When the owner opens the revenue report for this month
- Expected results:
  - Then the revenue shown equals those payments
  - And it is broken down by that plan and location

Test design: UI · @acceptance @local-sign-in · payments created in the test · not mocked · insights seed from slice S10

#### owner should receive a spreadsheet of a report

- Covers: `#9291`
- Oracle: the same report the owner is looking at. The app spec `#9291` says the file holds only what that person may see. The rows match the report on screen.
- Steps:
  1. Given the owner is looking at a revenue report for their locations
  2. When they export it
- Expected results:
  - Then they receive a spreadsheet
  - And its rows match the report they were shown

Test design: UI · @acceptance @local-sign-in · payments created in the test · not mocked · insights seed from slice S10

#### owner should see a report's figure when they ask in plain language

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

#### coach should be told a revenue question is outside their role

- Covers: `#9293`
- Oracle: the app spec `#9293` (a coach who asks about revenue is told it is outside their role, and is given nothing). Not a calculation shared with the app.
- Steps:
  1. Given Reporting is on
  2. When a coach asks how much the gym took this month
- Expected results:
  - Then they are told the question is outside their role
  - And no revenue figure is shown

Test design: UI · @acceptance @local-sign-in · coach login · not mocked · insights seed from slice S10

### Attendance analytics (`#9300`, `#9301`)

#### owner should see which hours are busiest

- Covers: `#9300`
- Oracle: the attendance this scenario records by hour and weekday, and the app spec `#9300` (the page shows attendance by hour and weekday for each location). The busiest hour is the one with the most of those records.
- Steps:
  1. Given Attendance analytics is on
  2. And one hour has more check-ins than the others
  3. When the owner opens attendance analytics
- Expected results:
  - Then that hour is shown as the busiest
  - And the counts are by weekday for the location

Test design: UI · @acceptance @local-sign-in · attendance created in the test · not mocked · insights seed from slice S10

#### owner should see which classes fill

- Covers: `#9301`
- Oracle: the class capacities and the bookings or check-ins this scenario records. The app spec `#9301` says each class shows its average fill. Fill is attendances divided by capacity, from those records.
- Steps:
  1. Given classes with a capacity, some full and some quiet
  2. When the owner views class trends
- Expected results:
  - Then each class shows its average fill
  - And the full classes are distinguished from the quiet ones

Test design: UI · @acceptance @local-sign-in · classes and attendance created in the test · not mocked · insights seed from slice S10

### Revenue forecasting (`#9310`, `#9311`)

#### owner should see expected revenue to the financial year end

- Covers: `#9310`
- Oracle: the membership schedules this scenario creates and the financial year end the owner set. The app spec `#9310` says each month to that date is shown, with a low and a high. The months shown run to that date. The range itself is the app's forecast, so this journey checks the months and the basis, not the percentile arithmetic (that stays T1).
- Steps:
  1. Given Revenue forecasting and Billing are on
  2. And the financial year ends on 31 December
  3. When the owner opens the forecast
- Expected results:
  - Then each month to 31 December is shown
  - And a low and a high are shown for the year
  - And the page says the forecast is based on current memberships

Test design: UI · @acceptance @local-sign-in · memberships with schedules created in the test · not mocked · insights seed from slice S11

#### owner should be told the forecast is uncertain when history is short

- Covers: `#9311`
- Oracle: the billing history this scenario creates (under three months), and the app spec `#9311` (the forecast is marked uncertain and uses scheduled renewals only). Not a calculation shared with the app.
- Steps:
  1. Given less than three months of billing history
  2. When the owner opens the forecast
- Expected results:
  - Then they are told the forecast is uncertain
  - And the reason is the short history
  - And the forecast is built from scheduled renewals only

Test design: UI · @acceptance @local-sign-in · a short billing history created in the test · not mocked · insights seed from slice S11

### Member insights (`#9320`, `#9321`, `#9324`)

#### coach should see who is thriving and who is drifting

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

#### coach should see a draft message that has not been sent

- Covers: `#9321`
- Oracle: the drifting member from this scenario, and the app spec `#9321` (a draft is shown and is sent only if a person sends it). The member's messages before the scenario are the oracle that nothing was sent.
- Steps:
  1. Given a drifting adult member
  2. When the coach opens them
- Expected results:
  - Then a draft personal message is shown
  - And the member has not been sent it

Test design: UI · @acceptance @local-sign-in · member created in the test · not mocked · insights seed from slice S12

#### member should be told about health labels when they join

- Covers: `#9324`
- Oracle: the organisation's privacy notice, and the app spec `#9324` (joining tells an adult that staff see a health label from attendance, bookings and payments). Not a calculation shared with the app.
- Steps:
  1. Given Member insights is on
  2. When an adult joins
- Expected results:
  - Then the privacy notice says staff see a health label from their attendance, bookings and payments

Test design: UI · @acceptance · join flow · not mocked · insights seed from slice S12

#### member should be left out of health labels after opting out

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

None. The financial year end defaults to 31 December unless the owner sets another (answered 2026-12-13).

## Rejected

- A report emailed on a chosen day, in each recipient's own scope · T2 · `#9291` · report schedule IT · Why not T6: the export journey already shows the file. The send runs unattended
- Timetable suggestions from the attendance agent · T2 · `#9302` · suggestion IT · Why not T6: the suggestions are proposals the app repo checks, and AI quality tests are advisory
- A what-if leaves billing unchanged · T2 · `#9312` · forecast what-if IT · Why not T6: proving the invoices are untouched is a database check
- An explanation of why the forecast moved · T2 · `#9313` · forecast explanation IT · Why not T6: the explanation may use only the forecast inputs, which the app repo asserts
- A member under 18 is never labelled · T1 · `#9322` · health exclusion unit test · Why not T6: the exclusion happens before any label is stored, so a visitor never sees the child on the list to begin with
- How many drifting members later cancelled · T2 · `#9323` · health look-back IT · Why not T6: the 90-day count is a query, not a journey
- An empty dashboard, a partial one, or a dashboard that fails to load · T4 · `#9280` · `src/bjjeire-app` dashboard integration test (task T090) · Why not T6: research R14 puts those states in the app repo. Acceptance Coverage does not list them
- Every dashboard figure's list, including payments · T2 · `#9281` · dashboard IT (task T085) · Why not T6: opening the active-member figure is the journey. Each figure matching its list is the same query
- A front-desk login sees no money on the dashboard · T2 · `#9282` · dashboard role IT (task T086) · Why not T6: the coach journey is the one a visitor proves. The role matrix is the app repo's
- The dashboard answers within three seconds for a very large organisation · T2 · `none` · dashboard performance IT (task T089, SC-005) · Why not T6: a timed query on a large fixture, not a visitor journey
- Retention, churn, length of membership, attendance, and revenue by item or payment method · T1 · `#9290` · metric catalogue unit test (task T164) · Why not T6: the revenue report is the one journey. The other figures are the same catalogue rule
- A report figure equals the list behind it · T2 · `#9290` · report IT · Why not T6: the dashboard drill-down is the visitor journey. FR-081 for each report figure is the app repo's query check
- A spreadsheet keeps accented names · T2 · `#9291` · export IT · Why not T6: the export journey already matches the rows on screen. The file's byte-order mark is research R12
- How a plain-language answer is worded, including an ambiguous question · advisory · `#9292` · reporting-agent quality set · Why not T6: the journey already checks the figure equals the fixed report. Quality tests are advisory (research R14)
- A manager's report stays inside their locations, and a coach or front desk gets no money metrics from it · T2 · `#9293` · report scope IT (task T168) · Why not T6: the dashboard shows location scope, and the coach question shows the refusal
- Attendance by coach, and how busy hours move across weeks · T1 · `#9300` · metric catalogue unit test (task T164) · Why not T6: the busiest hour, with counts by weekday, is the journey
- The fill level an owner chooses for an under-full class · T1 · `#9301` · metric catalogue unit test (task T164) · Why not T6: full versus quiet is the journey. The threshold is the catalogue
- The forecast opened in the last month of the year shows the next year, and a new location is marked as having no history · T2 · `#9310` · forecast IT (task T180) · Why not T6: the journey already checks the months run to the year end the owner set. The marks are forecast inputs
- Thriving and steady labels, and each reason code · T1 · `#9320` · health label unit test (task T192) · Why not T6: one drifting member with the attendance reason is the journey. The other labels are that rule's arithmetic
- Opting back in restores a health label · T2 · `#9324` · member insights IT (task T194) · Why not T6: the opt-out journey already shows the label is gone
- A member never sees their own health label · T2 · `#9324` · member insights IT · Why not T6: there is no member page for the label. Staff seeing it, the notice and the opt-out are the journeys
- A deleted member's attendance stays in the figures without their name · T2 · `none` · attendance retention IT · Why not T6: spec 010's edge case is a stored-record rule, not an Acceptance Coverage journey
- The wrong role, location or switched-off flag on an Insights route · T2 · `none` · route refusal IT · Why not T6: research R14 owns that matrix. The visitor journeys already show a coach without money and a manager's own locations

## Findings

None.
