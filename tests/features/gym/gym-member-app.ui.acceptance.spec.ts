// spec: specs/features/gym.md
// seed: tests/agents/seed.spec.ts
import { featureSwitchedOnGiven } from '@api/support';
import { squash } from '@squash/annotations';
import { gymTestConfig, test } from './fixtures';

test.use(gymTestConfig);

// The member, their location, classes and rank are this test's own. Only the organisation's logo is mocked.
test.describe('Gym member app UI acceptance', { tag: ['@gym', '@ui', '@mobile', '@squash'] }, () => {
  const expectMemberAppOn = featureSwitchedOnGiven('MemberApp');

  test.beforeEach(() => {
    expectMemberAppOn();
  });

  test(
    'member should see their own gym when they open the phone app',
    {
      tag: ['@acceptance', '@local-sign-in', '@gym-extras-on'],
      annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
    },
    async ({ memberAppPage, progressPage, account, memberGym, organisationBrand }) => {
      await test.step('Given a member signed in on a phone', async () => {
        await memberAppPage.signInAs(account.session);
      });

      await test.step("When they open the gym's app", async () => {
        await memberAppPage.open();
      });

      await test.step("Then they see the organisation's name and logo", async () => {
        await memberAppPage.expectShowsOrganisation(organisationBrand);
      });

      await test.step('And they see the timetable for their locations, their bookings, their membership and their progress', async () => {
        await memberAppPage.expectNextBooking(memberGym.nextBooking);
        await memberAppPage.openTimetable();
        await memberAppPage.expectListsSessions(memberGym.timetable);
        await memberAppPage.openMembership();
        await memberAppPage.expectShowsMembership(memberGym.planName);
        await memberAppPage.openProgress();
        await progressPage.expectRankAndHistory(memberGym.progress);
        await progressPage.expectStillToDo(memberGym.progress);
      });
    },
  );
});
