// spec: specs/features/gym.md
// seed: tests/agents/seed.spec.ts
import { TIMEOUTS } from '@shared/config/timeouts';
import { squash } from '@squash/annotations';
import { gymTestConfig, test } from './fixtures';

test.use(gymTestConfig);

/** The app replaces a code within 30 seconds, and that wait is on top of the test's own steps. */
const CODE_CHANGE_WAIT_MS = 40_000;

// The other two check-in scenarios are in gym.ui.acceptance.spec.ts. Moving them would give each a new Squash case.
test.describe('Gym check-in rules UI acceptance', { tag: ['@gym', '@ui', '@desktop', '@squash'] }, () => {
  test(
    'member should be let in with the code on screen when the app has stayed open',
    {
      tag: ['@acceptance', '@local-sign-in', '@gym-extras-on'],
      annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
    },
    async ({ deskMember, account, memberAppPage, frontDeskTablet }) => {
      test.setTimeout(TIMEOUTS.max + CODE_CHANGE_WAIT_MS);
      let firstCode = '';

      await test.step('Given a member with their check-in code open on the app', async () => {
        await deskMember.joinPlan();
        await memberAppPage.openAs(account.session);
        firstCode = await memberAppPage.readCheckInCode();
      });

      await test.step('When they leave the app open until that code is replaced', async () => {
        await memberAppPage.expectCodeReplaced(firstCode);
      });

      await test.step('And show the code now on screen at the front-desk tablet', async () => {
        await frontDeskTablet.checkIn(await memberAppPage.readCheckInCode());
      });

      await test.step('Then they are let in', async () => {
        await frontDeskTablet.expectLetIn(deskMember.memberName);
      });
    },
  );

  // A class pack with no classes left covers no class. Staff read refusals only while Facility access is on.
  test.describe(() => {
    test.use({ deskClassesInPlan: 0 });

    test(
      'coach should be asked for a reason when letting a refused member in',
      {
        tag: ['@acceptance', '@local-sign-in', '@gym-extras-on'],
        annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ todayClass, deskMember, account, memberAppPage, frontDeskTablet, coachAttendance }) => {
        await test.step('Given a member refused check-in for a class', async () => {
          await deskMember.joinPlan();
          await memberAppPage.openAs(account.session);
          await frontDeskTablet.attemptClass(await memberAppPage.readCheckInCode(), todayClass.className);
        });

        await test.step('When a coach lets them in without a reason', async () => {
          await coachAttendance.open();
          await coachAttendance.attemptLetInWithoutReason(deskMember.memberName);
        });

        await test.step('Then the coach is asked for a reason', async () => {
          await coachAttendance.expectReasonRequired(deskMember.memberName);
        });

        await test.step('And the member is still refused', async () => {
          await coachAttendance.open();
          await coachAttendance.expectStillRefused(deskMember.memberName);
        });
      },
    );
  });
});
