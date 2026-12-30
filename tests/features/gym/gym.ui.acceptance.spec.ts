// spec: specs/features/gym.md
// seed: tests/agents/seed.spec.ts
import { featureSwitchedOnGiven } from '@api/support';
import { squash } from '@squash/annotations';
import { ALL_FEATURES_ENABLED } from '@ui/fixtures/feature-flags.fixture';
import { bookedUnderUseCreditRule, GYM_BOOKING_COPY } from '@ui/pages/gym/gym.constants';
import { expect, gymTestConfig, test } from './fixtures';
import { SEEDED_GYM_LOCATION, SEEDED_PROVIDED_BELT_SYSTEMS } from './seeded';

test.use(gymTestConfig);

const COACH_REASON = 'PW drop-in agreed at the desk';

/** The one class the mock offers after the failure. The date is fixed, far ahead, so it never depends on today. */
const TRIAL_CLASS = {
  sessionId: 'trial-retry-session',
  classId: 'trial-retry-class',
  className: 'Trial After Retry Gi',
  locationId: SEEDED_GYM_LOCATION.id,
  startsAt: '2099-01-05T19:00:00Z',
  endsAt: '2099-01-05T20:00:00Z',
};

test.describe('Gym UI acceptance on mobile', { tag: ['@gym', '@ui', '@mobile', '@squash'] }, () => {
  test(
    'member should see what is left for the next stripe',
    {
      tag: ['@acceptance', '@local-sign-in'],
      annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
    },
    async ({ progressPage, account, stripeInProgress }) => {
      await test.step('Given a member with a rank and some classes still to go', async () => {
        await stripeInProgress.setClassRequirement();
        await stripeInProgress.recordAttendancesSincePromotion();
      });

      await test.step('When they open their progress', async () => {
        await progressPage.openAs(account.session);
      });

      await test.step('Then they see their rank and their promotion history', async () => {
        await progressPage.expectRankAndHistory(stripeInProgress.progress);
      });

      await test.step('And they see, as still to do, how many of the required classes they have done', async () => {
        await progressPage.expectStillToDo(stripeInProgress.progress);
      });
    },
  );
});

test.describe('Gym UI acceptance', { tag: ['@gym', '@ui', '@desktop', '@squash'] }, () => {
  // These read the environment's own Booking, Billing and Point of sale. The check runs in a hook, before the fixtures
  // create records, so a wrong GYM_EXTRAS_FLAG fails by name instead of in a fixture.
  test.describe(() => {
    const expectGymExtrasOn = featureSwitchedOnGiven('Booking', 'Billing', 'PointOfSale');

    test.beforeEach(() => {
      expectGymExtrasOn();
    });

    test(
      'member should join the waitlist when a class is full',
      {
        tag: ['@acceptance', '@local-sign-in', '@gym-extras-on'],
        annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ bookingsPage, fullClass }) => {
        await test.step('Given a class with one place left', async () => {
          await bookingsPage.openAs(fullClass.first);
          await bookingsPage.waitForAPlaceLeft(fullClass.className);
        });

        await test.step('When a member books it', async () => {
          await bookingsPage.book(fullClass.className);
        });

        await test.step('And a second member asks for a place', async () => {
          await bookingsPage.openAs(fullClass.second);
          await bookingsPage.askForPlace(fullClass.className);
        });

        await test.step('And the second member chooses to join the waitlist', async () => {
          await bookingsPage.expectNotListedInYourBookings(fullClass.className);
          await bookingsPage.joinWaitlist(fullClass.className);
        });

        await test.step('Then the first member holds the place', async () => {
          await bookingsPage.openAs(fullClass.first);
          await bookingsPage.expectHoldsThePlace(fullClass.className);
        });

        await test.step('And the second member was told the class is full', async () => {
          await bookingsPage.openAs(fullClass.second);
          await bookingsPage.expectToldTheClassIsFull(fullClass.className);
        });

        await test.step('And the second member is first on the waitlist', async () => {
          await bookingsPage.expectFirstOnTheWaitlist(fullClass.className);
        });
      },
    );

    test(
      'front desk should see the total with tax after selling a drop-in for cash',
      {
        tag: ['@acceptance', '@local-sign-in', '@gym-extras-on'],
        annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ tillPage, cashSale }) => {
        await test.step('Given Point of sale is on and Billing is on', async () => {
          await tillPage.open();
          await tillPage.waitUntilDropInCanBeSold(cashSale.itemLabel);
        });

        await test.step('And front desk is signed in at the till', async () => {
          await tillPage.waitSignedIn();
        });

        await test.step('When they sell a drop-in to a member', async () => {
          await tillPage.sellDropIn(cashSale);
        });

        await test.step('And they take cash', async () => {
          await tillPage.takeCash();
        });

        await test.step('Then the till showed the drop-in, the tax and the total before payment', async () => {
          await tillPage.expectShowedDropInTaxAndTotal(cashSale.quote);
        });

        await test.step('And the sale shows as paid by cash', async () => {
          await tillPage.expectPaidByCash();
        });
      },
    );

    test(
      'member should see a desk sale in their billing',
      {
        tag: ['@acceptance', '@local-sign-in', '@gym-extras-on'],
        annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ tillPage, memberBillingPage, deskSale }) => {
        await test.step('Given front desk completed a cash sale to a member at the till', async () => {
          await tillPage.open();
          await tillPage.waitUntilDropInCanBeSold(deskSale.itemLabel);
          await tillPage.sellDropIn(deskSale);
          await tillPage.takeCash();
        });

        await test.step('When front desk emails the receipt to an address they type', async () => {
          await tillPage.emailReceipt(deskSale.receiptAddress);
        });

        await test.step("And the owner opens that member's billing", async () => {
          await memberBillingPage.openAsOwner(deskSale);
        });

        await test.step('Then the till says the receipt was sent', async () => {
          await tillPage.expectReceiptSent();
        });

        await test.step("And the sale's invoice and cash payment are listed in the member's billing", async () => {
          await memberBillingPage.expectListsInvoiceAndCashPayment(deskSale);
        });
      },
    );
  });

  test(
    'owner should see the belt systems the organisation provides',
    {
      tag: ['@smoke', '@acceptance', '@local-sign-in'],
      annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
    },
    async ({ beltsPage }) => {
      await test.step('Given the owner is signed in', async () => {
        await beltsPage.signInAsOwner();
      });

      await test.step('When they open belt systems', async () => {
        await beltsPage.open();
      });

      await test.step("Then the adult system and the children's system are both listed", async () => {
        await beltsPage.expectLists(SEEDED_PROVIDED_BELT_SYSTEMS);
      });

      await test.step('And this location shows which of those systems it uses', async () => {
        await beltsPage.expectLocationUses(SEEDED_GYM_LOCATION.name, SEEDED_PROVIDED_BELT_SYSTEMS);
      });
    },
  );

  test(
    'coach should see a member on the readiness list when they have met the next stripe',
    {
      tag: ['@acceptance', '@local-sign-in'],
      annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
    },
    async ({ readinessPage, metStripe }) => {
      await test.step('Given the next stripe needs a set number of classes', async () => {
        await metStripe.setClassRequirement();
      });

      await test.step('And the member has that many attendances since their last promotion', async () => {
        await metStripe.recordAttendancesSincePromotion();
      });

      await test.step('When a coach opens the readiness list', async () => {
        await readinessPage.openAsCoach(metStripe.coachEmail);
      });

      await test.step('Then the member is listed, with the classes they met', async () => {
        await readinessPage.expectListedWithClasses(metStripe.member);
      });

      await test.step('And their rank is unchanged', async () => {
        await readinessPage.expectRankUnchanged(metStripe.member);
      });
    },
  );

  test(
    'member should hold the same rank at a second location',
    {
      tag: ['@acceptance', '@local-sign-in'],
      annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
    },
    async ({ memberPage, sameRank }) => {
      await test.step('Given a member promoted at one location', async () => {
        await sameRank.promoteAtFirstLocation();
      });

      await test.step('When a coach at another location of the same organisation opens that member', async () => {
        await memberPage.openAsCoach(sameRank);
      });

      await test.step('Then the member holds the same rank there', async () => {
        await memberPage.expectHoldsRank(sameRank.rankLine);
      });
    },
  );

  test(
    'member should be let in when their membership covers this time',
    {
      tag: ['@acceptance', '@local-sign-in', '@gym-extras-on'],
      annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
    },
    async ({ deskMember, account, memberAppPage, frontDeskTablet, ownerAccessLog }) => {
      await test.step('Given a member whose plan covers this location at this hour', async () => {
        await deskMember.joinPlan();
      });

      await test.step('When they show their code at the front-desk tablet', async () => {
        await memberAppPage.openAs(account.session);
        await frontDeskTablet.checkIn(await memberAppPage.readCheckInCode());
      });

      await test.step('Then they are let in', async () => {
        await frontDeskTablet.expectLetIn(deskMember.memberName);
      });

      await test.step('And the owner can see that entry in the access log', async () => {
        await ownerAccessLog.open();
        await ownerAccessLog.expectAllowedEntry(deskMember.memberName);
      });
    },
  );

  // A plan limits entry by hours, so "open mat only" is a plan open for its open mat's hours, which are not these.
  test.describe(() => {
    test.use({ planHoursAhead: 12 });

    test(
      'member should be refused entry when they are outside their hours',
      {
        tag: ['@acceptance', '@local-sign-in', '@gym-extras-on'],
        annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ deskMember, account, memberAppPage, frontDeskTablet, ownerAccessLog }) => {
        await test.step('Given a member whose plan covers open mat only', async () => {
          await deskMember.joinPlan();
        });

        await test.step('When they try to enter outside those hours', async () => {
          await memberAppPage.openAs(account.session);
          await frontDeskTablet.checkIn(await memberAppPage.readCheckInCode());
        });

        await test.step('Then they are refused', async () => {
          await frontDeskTablet.expectRefusedOutsideHours();
        });

        await test.step('And staff see that the reason is the hours', async () => {
          await ownerAccessLog.open();
          await ownerAccessLog.expectRefusedOutsideHours(deskMember.memberName);
        });
      },
    );
  });

  // These two mock the whole trial page, so Booking is pinned on here only. Other tests read the real switches.
  test.describe(() => {
    test.use({ featureFlagOverrides: { ...ALL_FEATURES_ENABLED, Booking: true } });

    test(
      'visitor should be told when no class is open for a trial',
      {
        tag: ['@acceptance'],
        annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ trialPage, mockFeatureLocations, mockTrialClasses }) => {
        await test.step('Given no class is open for a trial this week', async () => {
          await mockFeatureLocations({ [SEEDED_GYM_LOCATION.id]: { Booking: true } });
          await mockTrialClasses([]);
        });

        await test.step('When a visitor opens the trial class page', async () => {
          await trialPage.open();
        });

        await test.step('Then they are told there are no classes open to a trial this week', async () => {
          await trialPage.expectToldNoClassesAreOpen();
        });

        await test.step('And no trial booking form is offered', async () => {
          await trialPage.expectNoBookingForm();
        });
      },
    );

    test(
      'visitor should be able to try again when the trial classes cannot be loaded',
      {
        tag: ['@acceptance'],
        annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ trialPage, mockFeatureLocations, mockTrialClasses, mockTrialClassesFailure }) => {
        await test.step('Given a visitor is on the trial class page and has been told the classes could not be loaded', async () => {
          await mockFeatureLocations({ [SEEDED_GYM_LOCATION.id]: { Booking: true } });
          await mockTrialClassesFailure();
          await trialPage.open();
          await trialPage.expectToldClassesCouldNotBeLoaded();
        });

        await test.step('When the classes can be loaded again', async () => {
          await mockTrialClasses([TRIAL_CLASS]);
        });

        await test.step('And the visitor tries again', async () => {
          await trialPage.tryAgain();
        });

        await test.step('Then the class from the fixed body is offered', async () => {
          await trialPage.expectClassOffered(TRIAL_CLASS.className);
        });

        await test.step('And the load failure is no longer shown', async () => {
          await trialPage.expectNoLoadFailure();
        });
      },
    );
  });
});

// The class, the pack and the cancellation rule are at a location this test creates, so no other test sees the rule.
test.describe('Gym late-cancellation UI acceptance', { tag: ['@gym', '@ui', '@desktop', '@squash'] }, () => {
  const expectBookingOn = featureSwitchedOnGiven('Booking');

  test.beforeEach(() => {
    expectBookingOn();
  });

  test(
    'member should see the late-cancellation rule when booking',
    {
      tag: ['@acceptance', '@local-sign-in', '@gym-extras-on'],
      annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
    },
    async ({ bookingsPage, account, lateCancel }) => {
      await test.step('Given the owner counts a late cancel as a used class', async () => {
        await lateCancel.countLateCancelAsUsed();
      });

      const confirmation = await test.step('When a member books a class', async () => {
        await bookingsPage.openAs(account.session);
        await bookingsPage.book(lateCancel.className);
        return bookingsPage.readBookingConfirmation();
      });

      await test.step('And they cancel after that window', async () => {
        await bookingsPage.cancel(lateCancel.className, GYM_BOOKING_COPY.cancelledLate);
      });

      await test.step('Then the booking showed that a late cancel counts as a used class', () => {
        expect(confirmation).toBe(bookedUnderUseCreditRule(lateCancel.cancelWindowHours));
      });

      await test.step('And the class is counted as used', async () => {
        expect(await lateCancel.readClassesLeft(account.authHeaders)).toBe(lateCancel.classesInPack - 1);
      });
    },
  );
});

// The tablet and the member's app need Attendance, and the code is shown at /m only while MemberApp is on. The second
// check-in is the member's app, which has no button to press for it.
test.describe('Gym check-in UI acceptance', { tag: ['@gym', '@ui', '@desktop', '@squash'] }, () => {
  test.use({ deskNeedsFacilityAccess: false });

  test(
    'member should see one attendance for a class however they check in',
    {
      tag: ['@acceptance', '@local-sign-in', '@gym-extras-on'],
      annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
    },
    // The class is named before the tablet, which lists today's classes as it is paired.
    async ({ todayClass, deskMember, account, memberAppPage, frontDeskTablet, ownerAttendance }) => {
      await test.step("Given a class today at the member's location", async () => {
        await deskMember.joinPlan();
      });

      await test.step('When the member checks in for it', async () => {
        await memberAppPage.openAs(account.session);
        await frontDeskTablet.checkInToClass(await memberAppPage.readCheckInCode(), todayClass.className);
      });

      await test.step('And checks in for it again', async () => {
        await memberAppPage.openAs(account.session);
        await todayClass.checkInByApp(account.authHeaders, await memberAppPage.readCheckInCode());
      });

      await test.step('And staff mark them present on the roll', async () => {
        await todayClass.markOnRoll(deskMember.memberId);
      });

      await test.step('Then the class list shows the member once', async () => {
        await ownerAttendance.classList.open();
        await ownerAttendance.classList.expectListedOnce(todayClass.className, deskMember.memberName);
      });

      await test.step("And the member's history shows one attendance for that class", async () => {
        await ownerAttendance.member.open(deskMember);
        await ownerAttendance.member.expectOneAttendanceFor(todayClass.className);
      });
    },
  );

  // A class pack with no classes left is sold here and open at this hour, and still covers no class. Staff read
  // refusals only while Facility access is on.
  test.describe(() => {
    test.use({ deskNeedsFacilityAccess: true, deskClassesInPlan: 0 });

    test(
      'member should be refused check-in when the membership does not cover the class',
      {
        tag: ['@acceptance', '@local-sign-in', '@gym-extras-on'],
        annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ todayClass, deskMember, account, memberAppPage, frontDeskTablet, coachAttendance }) => {
        await test.step('Given a member whose plan does not cover this class', async () => {
          await deskMember.joinPlan();
        });

        await test.step('When they check in', async () => {
          await memberAppPage.openAs(account.session);
          await frontDeskTablet.attemptClass(await memberAppPage.readCheckInCode(), todayClass.className);
        });

        await test.step('And a coach allows them in with a reason', async () => {
          await coachAttendance.open();
          await coachAttendance.letIn(deskMember.memberName, COACH_REASON);
        });

        await test.step('Then the member is told why check-in was refused', async () => {
          await frontDeskTablet.expectRefusedNotCovered();
        });

        await test.step("And after the coach's reason, the class list shows them", async () => {
          await coachAttendance.expectListedWithReason(todayClass.className, deskMember.memberName, COACH_REASON);
        });
      },
    );
  });
});
