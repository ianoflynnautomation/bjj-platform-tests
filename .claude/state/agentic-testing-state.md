# Resume ledger

Command: `/resume-spec gym`
Spec: `specs/features/gym.md`
Tests: `tests/features/gym/` does not exist
Outcome: stopped, waiting for confirmation
Confirmed titles: none

## Approved

None. No `####` block has `- Status: approved`.

## Proposed (no test, not held)

The user must name a title. "Continue" implements nothing.

- member should see one attendance for a class however they check in · `#9220` · UI
- member should be refused check-in when the membership does not cover the class · `#9221` · UI
- owner should see the belt systems the organisation provides · `#9230` · UI
- coach should see a member on the readiness list when they have met the next stripe · `#9231` · UI
- member should see a new stripe after a coach promotes them · `#9232` · UI
- member should see what is left for the next stripe · `#9233` · UI
- member should hold the same rank at a second location · `#9235` · UI
- member should be let in when their membership covers this time · `#9260` · UI
- member should be refused entry when they are outside their hours · `#9261` · UI
- member should see their own gym when they open the phone app · `#9270` · UI
- member should not see a switched-off feature in the phone app · `#9273` · UI

## Skipped (Held says do not generate)

- owner should see a member marked paid by hand when billing is off · `#9210` · Billing off is shared organisation state
- member should be charged for the plan they chose when they join online · `#9211` · slice S6 held
- member should see one family charge when joining with two children · `#9212` · slice S6 held
- member should see the discount on the charge when they join with one · `#9213` · slice S6 held
- member should join the waitlist when a class is full · `#9240` · slice S7 held
- member should be moved into a class when a place opens · `#9241` · slice S7 held
- member should see the late-cancellation rule when booking · `#9242` · slice S7 held
- member should hold a private-lesson time after booking one · `#9243` · slice S7 held, and Billing off
- visitor should see a trial confirmation after booking a trial class · `#9244` · slice S7 held
- front desk should see the total with tax after selling a drop-in for cash · `#9250` · slice S9 held
- member should see a desk sale in their billing · `#9252` · slice S9 held
- coach should get an answer only from what they may see · `#9330` · slice S13 held
- owner should see a proposal left unchanged until they confirm it · `#9331` · slice S13 held
- owner should still use a feature when its agent is off · `#9332` · slice S13 held
- owner should see each feature's AI use against the monthly allowance · `#9333` · slice S13 held

## Not run

Preflight, writers, spec check, repeat run, and review. No title is confirmed.
