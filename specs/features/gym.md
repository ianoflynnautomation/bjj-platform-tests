# Acceptance spec: Gym

**App spec**: `bjjeire-java/specs/features/gym.md` (design record `bjjeire-java/specs/010-gym-management-insights/spec.md`; overlay: `bjjeire-java/specs/stc/gym/spec.md`)
**Requirements**: `bjjeire/requirements` · platform epic, spec 010 Gym module (`#9210`–`#9273`, agents `#9330`–`#9333`. Provisional: the epic and issues do not exist yet)
**Slice**: `tests/features/gym/` · `src/ui/pages/gym/` · `src/api/features/gym/` (planned)
**Seeded**: members, plans and classes for two locations (test dataset). From slice S4: the Adult and Kids belt systems at both locations, a requirement on the first blue stripe and one kids stripe, and imported ranks for three members; Aoife Byrne's member record is linked to the local account `aoife.byrne@example.test`, so her `/m/progress` has data. Sessions are not seeded. A scenario that writes creates its own member and removes it afterwards
**Agent seed**: `tests/agents/seed.spec.ts`
**Status**: planned · **Written**: 2026-12-13

Staff run the gym day to day, and members book, check in and see their rank. The features page (`#9200`–`#9206`) is planned in `platform.md`. Insights figures are `insights.md`. This file plans the visitor journeys only. Rules the app repo owns at a lower tier are under Rejected.

## Coverage

| Criterion | Owned by                                           |
| --------- | -------------------------------------------------- |
| `#9210`   | Planned below                                      |
| `#9211`   | Planned below                                      |
| `#9212`   | Planned below                                      |
| `#9213`   | Planned below                                      |
| `#9214`   | App repo (T2 billing run). Rejected below          |
| `#9215`   | App repo (T2 billing history). Rejected below      |
| `#9220`   | Planned below                                      |
| `#9221`   | Planned below                                      |
| `#9222`   | App repo (T2 no-show sweep). Rejected below        |
| `#9223`   | App repo (T4 offline tablet). Rejected below       |
| `#9230`   | Planned below                                      |
| `#9231`   | Planned below                                      |
| `#9232`   | Planned below                                      |
| `#9233`   | Planned below                                      |
| `#9234`   | App repo (T2 import). Rejected below               |
| `#9235`   | Planned below                                      |
| `#9240`   | Planned below                                      |
| `#9241`   | Planned below                                      |
| `#9242`   | Planned below                                      |
| `#9243`   | Planned below                                      |
| `#9244`   | Planned below                                      |
| `#9250`   | Planned below                                      |
| `#9251`   | App repo (T2 stock). Rejected below                |
| `#9252`   | Planned below                                      |
| `#9253`   | App repo (T2 till-day IT). Rejected below          |
| `#9260`   | Planned below                                      |
| `#9261`   | Planned below                                      |
| `#9262`   | App repo (T2 access log). Rejected below           |
| `#9270`   | Planned below                                      |
| `#9271`   | App repo (T2 one athlete identity). Rejected below |
| `#9272`   | App repo (T2 push). Rejected below                 |
| `#9273`   | Planned below                                      |
| `#9330`   | Planned below                                      |
| `#9331`   | Planned below                                      |
| `#9332`   | Planned below                                      |
| `#9333`   | Planned below                                      |

## Scenarios

### UI

1. member should join the waitlist when a class is full · #9240
2. front desk should see the total with tax after selling a drop-in for cash · #9250
3. member should see a desk sale in their billing · #9252

## Constraints

- A feature that is off does not appear, and a request to it is refused. Essentials shows members, plans, the timetable, attendance, belts and the dashboard.
- A member holds one rank for the whole organisation.
- An agent proposes. A person confirms before anything changes.
- Billing off means a payment is recorded by hand. No card is asked for.

## Planned

### Members and plans (`#9210`–`#9213`)

#### owner should see a member marked paid by hand when billing is off

- Covers: `#9210`
- Oracle: the membership this scenario creates, and the app spec `#9210` (Billing off records paid, unpaid and method by hand, and asks for no card). Not a calculation shared with the app.
- Steps:
  1. Given Billing is off at the location
  2. And the owner is signed in
  3. When they add a member on a monthly plan
  4. And mark this month paid in cash
- Expected results:
  - Then the member is active
  - And the month shows as paid in cash
  - And no card is asked for

Test design: UI · @acceptance @local-sign-in · member created in the test and removed afterwards · not mocked · gym seed from slice S2

#### member should be charged for the plan they chose when they join online

- Covers: `#9211`
- Oracle: the plan this scenario publishes, and the app spec `#9211` (join picks a plan, a waiver and a payment method, then a charge each period). The first charge is that plan's price plus its sign-up fee, read from the plan record. Not a calculation shared with the app.
- Steps:
  1. Given Billing is on
  2. And a monthly plan with a sign-up fee is open to join
  3. When a visitor joins that plan on the join page and signs the waiver
  4. And saves a card on the payment provider's page
- Expected results:
  - Then they are an active member of that plan
  - And their billing shows a paid first charge of the plan price plus the sign-up fee
- Status: approved

Test design: UI · @acceptance · plan created in the test · card on the payment provider's hosted page in test mode; the charge shows only once the provider's event reaches the app, so the run needs event forwarding to the control plane · not mocked · gym seed from slice S6

#### member should see one family charge when joining with two children

- Covers: `#9212`
- Oracle: the family plan this scenario publishes, and the app spec `#9212` (two children are members, and the parent receives one charge per period). Not a calculation shared with the app.
- Steps:
  1. Given Billing is on
  2. And a family plan is open to join
  3. When a parent who does not train joins with two children
- Expected results:
  - Then both children are members
  - And the parent sees one charge for the period, with a line for each child
- Status: approved

Test design: UI · @acceptance · family plan created in the test · not mocked · gym seed from slice S6

#### member should see the discount on the charge when they join with one

- Covers: `#9213`
- Oracle: the discount this scenario creates (a fixed amount off), and the app spec `#9213` (the charge and the receipt show it). The expected charge is the plan price minus that amount, taken from the discount record, not from the app's proration code.
- Steps:
  1. Given Billing is on
  2. And the owner has a discount of a fixed amount with a code
  3. When a member joins a plan and types that code
- Expected results:
  - Then the charge is the plan price minus the discount
  - And the receipt names the discount
- Status: approved

Test design: UI · @acceptance · plan and discount created in the test · not mocked · gym seed from slice S6

### Check-in (`#9220`, `#9221`)

#### member should see one attendance for a class however they check in

- Covers: `#9220`
- Oracle: the class this scenario creates, and the app spec `#9220` (tablet, code, app and roll call record one attendance). Not a calculation shared with the app.
- Steps:
  1. Given a class today at the member's location
  2. When the member checks in for it
  3. And checks in for it again
- Expected results:
  - Then the class list shows the member once
  - And the member's history shows one attendance for that class

Test design: UI · @acceptance · class and member created in the test · not mocked · gym seed from slice S3

#### member should be refused check-in when the membership does not cover the class

- Covers: `#9221`
- Oracle: the app spec `#9221` (a membership that does not cover the location or class is refused with the reason, and staff can override only with a reason). Not a calculation shared with the app.
- Steps:
  1. Given a member whose plan does not cover this class
  2. When they check in
  3. And a coach allows them in with a reason
- Expected results:
  - Then the member is told why check-in was refused
  - And after the coach's reason, the class list shows them

Test design: UI · @acceptance @local-sign-in · member and class created in the test · not mocked · gym seed from slice S3

### Belts (`#9230`–`#9233`, `#9235`)

#### owner should see the belt systems the organisation provides

- Covers: `#9230`
- Oracle: the app spec `#9230` (adult and children's systems are provided, and the owner chooses which each location uses). Not a calculation shared with the app.
- Steps:
  1. Given the owner is signed in
  2. When they open belt systems
- Expected results:
  - Then the adult system and the children's system are both listed
  - And this location shows which of those systems it uses

Test design: UI · @acceptance @local-sign-in · organisation with no custom belts yet · not mocked · gym seed from slice S4

#### coach should see a member on the readiness list when they have met the next stripe

- Covers: `#9231`
- Oracle: the requirement this scenario sets (a class count), and the attendance recorded for the member. The app spec `#9231` says meeting it lists them and awards nothing. The count comes from the attendance this scenario records, not from the app's readiness function.
- Steps:
  1. Given the next stripe needs a set number of classes
  2. And the member has that many attendances since their last promotion
  3. When a coach opens the readiness list
- Expected results:
  - Then the member is listed, with the classes they met
  - And their rank is unchanged

Test design: UI · @acceptance @local-sign-in · member, requirement and attendances created in the test · not mocked · gym seed from slice S4

#### member should see a new stripe after a coach promotes them

- Covers: `#9232`
- Oracle: the promotion this scenario records, and the app spec `#9232` (the profile shows the date and the coach, and the member is told). Not a calculation shared with the app.
- Steps:
  1. Given a coach is signed in
  2. And a member is ready for the next stripe
  3. When the coach records the promotion
- Expected results:
  - Then the member's profile shows the new stripe, today's date and that coach
  - And the member is told

Test design: UI · @acceptance @local-sign-in · member created in the test · not mocked · gym seed from slice S4

#### member should see what is left for the next stripe

- Covers: `#9233`
- Oracle: the requirement this scenario sets and the member's recorded attendances. What is left is that requirement minus those attendances. The app spec `#9233` also shows rank and history.
- Steps:
  1. Given a member with a rank and some classes still to go
  2. When they open their progress
- Expected results:
  - Then they see their rank and their promotion history
  - And they see how many classes are left for the next stripe

Test design: UI · @acceptance @mobile · member created in the test · not mocked · gym seed from slice S4

#### member should hold the same rank at a second location

- Covers: `#9235`
- Oracle: the promotion recorded at the first location, and the app spec `#9235` (the same rank shows at every location of the organisation). Not a calculation shared with the app.
- Steps:
  1. Given a member promoted at one location
  2. When a coach at another location of the same organisation opens that member
- Expected results:
  - Then the member holds the same rank there

Test design: UI · @acceptance @local-sign-in · two locations and one member created in the test · not mocked · gym seed from slice S4

### Booking (`#9240`–`#9244`)

#### member should join the waitlist when a class is full

- Covers: `#9240`
- Oracle: the class capacity this scenario sets, and the app spec `#9240` (a free place is held; a full class offers the waitlist, which the member joins only by choosing it). Not a calculation shared with the app.
- Steps:
  1. Given a class with one place left
  2. When a member books it
  3. And a second member asks for a place
  4. And the second member chooses to join the waitlist
- Expected results:
  - Then the first member holds the place
  - And the second member was told the class is full
  - And the second member is first on the waitlist
- Status: approved

Test design: UI · @acceptance · class created in the test with capacity 1 · not mocked · gym seed from slice S7

#### member should be moved into a class when a place opens

- Covers: `#9241`
- Oracle: the waitlist order this scenario creates, and the app spec `#9241` (the first person waiting takes the freed place and is told). Not a calculation shared with the app.
- Steps:
  1. Given a full class with one member waiting
  2. When the booked member cancels in time
- Expected results:
  - Then the waiting member holds the place
  - And they are told
- Status: approved

Test design: UI · @acceptance · class, booking and waitlist created in the test · not mocked · gym seed from slice S7

#### member should see the late-cancellation rule when booking

- Covers: `#9242`
- Oracle: the cancellation rule the owner set for this scenario (a late cancel counts as a used class), and the app spec `#9242`. Not a calculation shared with the app.
- Steps:
  1. Given the owner counts a late cancel as a used class
  2. When a member books a class
  3. And they cancel after that window
- Expected results:
  - Then the booking showed that a late cancel counts as a used class
  - And the class is counted as used
- Status: approved

Test design: UI · @acceptance · class and rule created in the test · not mocked · gym seed from slice S7

#### member should hold a private-lesson time after booking one

- Covers: `#9243`
- Oracle: the coach's offered time this scenario creates, and the app spec `#9243` (the time is held, and the coach and member are told). With Billing off the lesson is marked to pay, not charged. Not a calculation shared with the app.
- Steps:
  1. Given Billing is off
  2. And a coach has offered a private-lesson time
  3. When a member books that time
- Expected results:
  - Then the member holds that time
  - And the coach and the member are both told
  - And the lesson is marked to pay, with no card asked for
- Status: approved

Test design: UI · @acceptance · offered time created in the test · not mocked · gym seed from slice S7

#### visitor should see a trial confirmation after booking a trial class

- Covers: `#9244`
- Oracle: the trial class this scenario publishes, and the app spec `#9244` (the visitor gets a confirmation, staff see the trial, and membership is offered after the class). Not a calculation shared with the app.
- Steps:
  1. Given a trial class on the gym's public page
  2. When a visitor books it with their name and email
  3. And the class has ended
- Expected results:
  - Then the visitor sees a confirmation
  - And staff see that trial on the class list
  - And the visitor is offered membership
- Status: approved

Test design: UI · @acceptance · trial class created in the test · not mocked · gym seed from slice S7

### Point of sale (`#9250`, `#9252`)

#### front desk should see the total with tax after selling a drop-in for cash

- Covers: `#9250`
- Oracle: the drop-in price and the location's tax rule this scenario sets, and the app spec `#9250` (the till shows the lines, the tax and the total before payment, and cash completes the sale at once). The expected tax is worked out from that price and rule, whether prices include tax or not. Not the app's till code.
- Steps:
  1. Given Point of sale is on and Billing is on
  2. And front desk is signed in at the till
  3. When they sell a drop-in to a member
  4. And they take cash
- Expected results:
  - Then the till showed the drop-in, the tax and the total before payment
  - And the sale shows as paid by cash
- Status: approved

Test design: UI · @acceptance @local-sign-in · drop-in plan, tax rule and member created in the test · cash, not a card reader · not mocked · `/admin/till` from slice S9

#### member should see a desk sale in their billing

- Covers: `#9252`
- Oracle: the sale this scenario completes for that member, and the app spec `#9252` (it appears in their billing history with its payment, and once paid a receipt can be emailed from the till). Not a calculation shared with the app.
- Steps:
  1. Given front desk completed a cash sale to a member at the till
  2. When front desk emails the receipt to an address they type
  3. And the owner opens that member's billing
- Expected results:
  - Then the till says the receipt was sent
  - And the sale's invoice and cash payment are listed in the member's billing
- Status: approved

Test design: UI · @acceptance @local-sign-in · member and sale created in the test · the receipt mail itself is not read · not mocked · `/admin/till` from slice S9

### Facility access (`#9260`, `#9261`)

#### member should be let in when their membership covers this time

- Covers: `#9260`
- Oracle: the plan's allowed hours and the location's clock for this scenario, and the app spec `#9260` (a covering membership is let in and the entry is logged). Not a calculation shared with the app.
- Steps:
  1. Given a member whose plan covers this location at this hour
  2. When they show their code at the front-desk tablet
- Expected results:
  - Then they are let in
  - And the owner can see that entry in the access log

Test design: UI · @acceptance · member and open-mat plan created in the test · kiosk page · not mocked · gym seed from slice S3

#### member should be refused entry when they are outside their hours

- Covers: `#9261`
- Oracle: the plan's allowed hours for this scenario, and the app spec `#9261` (outside those hours the member is refused and staff see why). Not a calculation shared with the app.
- Steps:
  1. Given a member whose plan covers open mat only
  2. When they try to enter outside those hours
- Expected results:
  - Then they are refused
  - And staff see that the reason is the hours

Test design: UI · @acceptance · open-mat-only plan created in the test · kiosk page · not mocked · gym seed from slice S3

### Members' app (`#9270`, `#9273`)

#### member should see their own gym when they open the phone app

- Covers: `#9270`
- Oracle: the organisation name and logo from the tenant's public config, the member's membership, and the app spec `#9270` (the phone app shows that name, the timetable, bookings, membership and progress). Not a calculation shared with the app.
- Steps:
  1. Given a member signed in on a phone
  2. When they open the gym's app
- Expected results:
  - Then they see the organisation's name and logo
  - And they see the timetable for their locations, their bookings, their membership and their progress

Test design: UI · @acceptance @mobile · member created in the test · not mocked · gym seed from slice S8

#### member should not see a switched-off feature in the phone app

- Covers: `#9273`
- Oracle: the owner setting for this scenario (Booking off), and the app spec `#9273` (a feature that is off does not appear). Not a calculation shared with the app.
- Steps:
  1. Given Booking is off for the organisation
  2. When a member opens the phone app
- Expected results:
  - Then booking is not offered

Test design: UI · @acceptance @mobile · feature setting created in the test · not mocked · gym seed from slice S8

### Agents (`#9330`–`#9333`)

#### coach should get an answer only from what they may see

- Covers: `#9330`
- Oracle: the app spec `#9330` and umbrella FR-070 (the agent answers only from what that person may see). The coach's locations are the ones on their login. Not a calculation shared with the app.
- Steps:
  1. Given a feature and its agent are on
  2. And a coach is signed in at one location
  3. When they ask the agent about another location
- Expected results:
  - Then the answer uses only their own location

Test design: UI · @acceptance @local-sign-in · two locations created in the test · not mocked · gym seed from slice S13. Needs the AI foundation (sub-record 012)

#### owner should see a proposal left unchanged until they confirm it

- Covers: `#9331`
- Oracle: the record before the proposal, and the app spec `#9331` (nothing changes until the person confirms). Not a calculation shared with the app.
- Steps:
  1. Given the agent proposes a change to a class
  2. When the owner has not confirmed it
- Expected results:
  - Then the class is unchanged

Test design: UI · @acceptance @local-sign-in · class created in the test · not mocked · gym seed from slice S13. Needs the AI foundation (sub-record 012)

#### owner should still use a feature when its agent is off

- Covers: `#9332`
- Oracle: the app spec `#9332` (switching the agent off keeps the feature working). Not a calculation shared with the app.
- Steps:
  1. Given Booking is on and its agent is off
  2. When a member books a class
- Expected results:
  - Then the member holds the place
  - And no agent is offered

Test design: UI · @acceptance · feature and agent settings created in the test · not mocked · gym seed from slice S13

#### owner should see each feature's AI use against the monthly allowance

- Covers: `#9333`
- Oracle: the metered use recorded for this scenario and the plan's allowance, and the app spec `#9333` (the owner sees use per feature, and a spent allowance stops only the agents). The figures are those meter records, not a model estimate.
- Steps:
  1. Given the organisation has used some of its monthly AI allowance
  2. When the owner opens AI usage
  3. And the allowance is then spent
- Expected results:
  - Then they see each feature's use against the allowance
  - And the agents stop
  - And the features themselves still work

Test design: UI · @acceptance @local-sign-in · meter records created in the test · not mocked · gym seed from slice S13. Needs the AI foundation (sub-record 012)

## Held for a product decision

The owner answered the open questions on 2026-12-13. The items below were found on 2026-12-17 against the local stack. None of them removes a block from Planned. Each one stops the block it names from being handed to the generator or the API tester until it is resolved.

- **Blocks for slices whose acceptance is still held (S6, S7, S9, S13).** Blocks: `#9211`, `#9212`, `#9213` (S6 Billing), `#9240`–`#9244` (S7 Booking), `#9250`, `#9252` (S9 Point of sale) and `#9330`–`#9333` (S13 agents). Expected: the journeys above. Observed when this note was written: the local app had no page for them. The admin menu lists Members, Plans, Timetable, Attendance, Access log, Belts, Readiness, Dashboard, Payments, Staff and Features only. The features page lists Billing, Booking, Point of sale and the Insights features as on, but only as switches. Source: the app spec `bjjeire-java/specs/features/gym.md` as it stood before those slices, and `specs/stc/gym/spec.md`. Owner: the app repo, when each remaining slice's hold is lifted. Do not generate these blocks yet. Their Test design lines already name the slice they wait for. The members' app (`#9270`, `#9273`) shipped in slice S8 and is ready to generate. `/m` is the phone home, with `/m/timetable` and `/m/membership`.
- **Billing is on locally, and two blocks need it off.** Blocks: `#9210` and `#9243`. Expected: Billing off at the location the scenario uses. Observed: the features page shows Billing on for every location, and the member page offers no payment form while it is on. The feature switch is organisation state that parallel specs share, so a spec that switches it off for the whole organisation would change every other gym spec. Question for the owner: may a scenario create its own location and switch Billing off for that location only (the features page has "Choose locations")? Until that is answered the generator should not turn the switch off for every location. The manual payment form itself was not observed, because Billing could not be switched off without writing shared state.
- **The timetable has no acceptance criterion.** Expected: a requirement issue for the timetable (spec 010 User Story 2, `bjjeire-java/specs/features/gym.md`: one session per occurrence in the next eight weeks, a public week view). Observed: no `#92xx` issue names it, so a T6 block would have `Covers: none`. The local stack also shows one session per class (two classes, two sessions, on 2026-12-20 and 2026-12-21), not an eight-week run, and the sessions page prints raw timestamps such as `2026-12-20T19:00:00Z`. The header above says sessions are not seeded, yet two exist. Question for the owner: is the sweep seeded for one week on purpose, and should the timetable get an acceptance criterion? A date-relative list is not a deterministic oracle until it does.
- **A seeded member's rank and promotion history disagree.** Block affected: `#9231`, and any block that reads Aoife Byrne's rank. Expected (app spec `#9232`, `#9233`): a recorded promotion changes the member's rank, so a promotion to Blue with one stripe on 2026-12-16 leaves her holding Blue with one stripe. Observed: the member's rank is Blue with no stripes since 2026-01-10, while her history lists a promotion to Blue with one stripe on 2026-12-16, recorded by Acceptance Manager (source coach). The readiness list still offers her "Promote to Blue, 1 stripe" with 12 of 10 classes and 48 of 8 weeks. This is either leftover state from a write against a seeded member (the data policy forbids that) or an app defect where a recorded promotion does not move the rank. Classification: unknown, no evidence of which. Owner: whoever owns the seeder, then the app repo. No block here depends on Aoife Byrne's rank, because each belt block creates its own member.

## Rejected

- A failed renewal becomes past due on the retry schedule · T2 · `#9214` · billing-run IT · Why not T6: the schedule and the fixed clock are not something a visitor can watch to the end
- Every invoice, refund and failed attempt on a member, and who may refund · T2 · `#9215` · member billing IT · Why not T6: the role matrix and the ledger list are the app repo's
- A booked member who never checks in is a no-show · T2 · `#9222` · no-show sweep IT · Why not T6: it runs when the class ends, with no one watching
- Check-ins kept on a tablet that lost its connection · T4 · `#9223` · kiosk integration test · Why not T6: the queue and the offline banner need a simulated disconnect the browser suite does not own
- An imported belt and promotion date · T2 · `#9234` · promotion import IT · Why not T6: the import file is a staff tool the app repo maps
- Merch sold at the desk drops the location's stock · T2 · `#9251` · sale stock IT · Why not T6: stock is proved with the shop's orders in the app repo
- Closing the till shows card, cash and the cash difference · T2 · `#9253` · till-day IT · Why not T6: the totals are proved by reading that day's sales. The arithmetic helper is T1
- The access log lists each entry and refusal · T2 · `#9262` · access-event IT · Why not T6: `#9260` already shows the owner one logged entry
- One sign-in across two organisations · T2 · `#9271` · athlete identity IT · Why not T6: the second organisation is another deployment
- A phone notification for a booking, a waitlist place, a failed payment or a promotion · T2 · `#9272` · push IT · Why not T6: delivery to a real phone is outside this suite

Added 2026-12-17 from the app spec's rules that no block above proves. Each is a recommendation for `bjj-platform`, not a test here.

- The same `opId` returns the stored check-in, a different `opId` for the same member and class writes no second attendance, and a time more than a day old or 30 seconds ahead is refused · T2 · `#9220` · `CheckInIT` in `src/bjjeire-api` · Why not T6: `#9220` already shows the visitor one attendance for two check-ins, and the time bounds are request validation
- The rotating app code is accepted for the current 30-second window and the window on either side · T1 · `#9220` · `RotatingCodesTest` in `src/bjjeire-api` · Why not T6: a clock-window rule, and the app spec already assigns it to T1
- A tablet token can check people in and read today's classes, cannot read the member list, and a revoked tablet is refused · T2 · `#9220` · `CheckInIT` or a kiosk token IT in `src/bjjeire-api` · Why not T6: it is a token-scope and role rule, and pairing needs a token shown once
- A coach or front desk sees a member but not the email, phone or date of birth, and a manager sees only their own locations · T2 · none (the member rules in the app spec's living gym page; no issue names them) · member admin IT in `src/bjjeire-api` · Why not T6: it is a role matrix, and the page rendering is T4 (`admin-gym-pages.integration.test.tsx`)
- A member's email is unique when present, name and date of birth are unique without one, and a plan that does not open stores nothing · T2 · none (same) · `MemberManualPaymentIT` in `src/bjjeire-api` · Why not T6: it is an invalid-value rule, with a response status as its observable
- Erasure blanks the personal fields and keeps the id · T2 · none (same) · member admin IT in `src/bjjeire-api` · Why not T6: it is a storage rule that no visitor watches
- A trial ends on its day, a read after it moves the membership to active, and freeze, thaw, change and cancel follow the membership states, including a cancel that waits for notice · T2 · none (same) · membership state IT in `src/bjjeire-api` · Why not T6: it is a state-machine matrix, and `#9210` already shows one membership opening
- A promotion to the rank a member already holds, or below it, is refused with `urn:bjjeire:promotion-exists`, and two people recording the same promotion at once keep one · T2 · `#9232` · `PromotionIT` in `src/bjjeire-api` · Why not T6: it is a conflict status and a race
- A correction supersedes the latest promotion once, is not dated before the promotion that gave the rank, and emails the member · T2 · `#9232` · `PromotionIT` in `src/bjjeire-api` · Why not T6: it is a history rule with a mail side effect
- An imported rank is refused for a member who already holds one in that system, and only the owner corrects an imported rank · T2 · `#9234` · `PromotionIT` in `src/bjjeire-api` · Why not T6: the import is a staff tool, and it is already rejected above
- A system edit cannot remove a rank a member holds or set a stripe count below the stripes held, and a stale edit answers 409 · T2 · `#9230` · `BeltSystemIT` in `src/bjjeire-api` · Why not T6: it is a version and invariant rule with an error as its observable
- A location that stops using a belt system keeps ranks and history, hidden there, and refuses promotions · T2 · `#9235` · `PromotionIT` in `src/bjjeire-api` · Why not T6: the app spec already assigns it to T2, and `#9235` shows the visitor the same rank at a second location once
- Readiness: a member with no date of birth does not meet an age requirement, a step with no requirement never makes anyone ready, weeks count whole weeks, and a requirement that asks for nothing is refused · T1 · `#9231` · `ReadinessTest` in `src/bjjeire-api` · Why not T6: each is a case of one pure function
- The readiness page lists each member and system once across locations, and a promotion from a row is recorded at that row's location · T4 · `#9231` · `admin-belts.integration.test.tsx` in `src/bjjeire-app` · Why not T6: it is list shaping that the page test proves with a mocked response
- When several memberships apply the strongest refusal is shown (frozen, then cancelled, then past due, then outside the hours, then not covered), a class pack with no classes left does not cover a class, and a past-due member is refused after the owner's grace days · T1 · `#9261` · `AccessRulesTest` in `src/bjjeire-api` · Why not T6: it is a precedence table, and `#9261` shows one refusal reason
- An entry that is not a class writes attendance only when the owner has chosen to count entries, and the access log is kept when Facility access is switched off · T2 · `#9262` · `AccessLogIT` in `src/bjjeire-api` · Why not T6: it is a setting and a flag rule, and `#9262` is already rejected above
- A gym feature that is off at a location answers 404 there, ahead of authentication when it is off everywhere, and switching it off keeps the recorded data · T2 · `#9204` · feature switch IT in `src/bjjeire-api` · Why not T6: the platform spec (`specs/features/platform.md`) owns the journey, and the refusal is a status
- The admin menu shows each entry only to the roles the app spec names (belts to the owner, readiness to an owner, a manager or a coach, access log to an owner or a manager) · T4 · none (the SPA routes in the app spec's living gym page) · `admin-gym-pages.integration.test.tsx` in `src/bjjeire-app` · Why not T6: it is a role-by-route matrix, so it needs one login per role

## Findings

None.
