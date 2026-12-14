// spec: specs/features/platform.md
// seed: tests/agents/seed.spec.ts
import { featureSwitchedOnGiven } from '@api/support';
import { test, platformTestConfig } from './fixtures';
import { SEEDED_MEDALLIST } from './seeded';

// Spec 007 slice 5: the athlete sign-in and account are unchanged by the staff logins. Read-only: the seeded medallist
// is never saved or deleted here.
test.use(platformTestConfig);

test.describe('Platform account holder UI acceptance', { tag: ['@platform', '@ui', '@desktop'] }, () => {
  const givenSwitchedOn = featureSwitchedOnGiven('Competitions');

  test(
    'account holder should see the same profile, sign-ups and medals after the move',
    { tag: ['@acceptance', '@competitions-on', '@local-sign-in'] },
    async ({ medallistSession, accountHolderPage }) => {
      await test.step('Given the seeded medallist account', async () => {
        givenSwitchedOn();
        await accountHolderPage.startSignedIn(medallistSession);
      });

      await test.step('When they sign in with the athlete sign-in and open their profile, sign-ups and medals', async () => {
        await accountHolderPage.openProfile();
        await accountHolderPage.openSignUps();
      });

      await test.step('Then the profile, sign-ups and medals are those seeded', async () => {
        await accountHolderPage.expectSignUps(SEEDED_MEDALLIST.competitionName, SEEDED_MEDALLIST.signUps);
        await accountHolderPage.expectSignedInAs(SEEDED_MEDALLIST.email);
        await accountHolderPage.expectName(SEEDED_MEDALLIST.firstName, SEEDED_MEDALLIST.lastName);
        await accountHolderPage.expectCompetitorDetails(SEEDED_MEDALLIST);
        await accountHolderPage.expectMedals(SEEDED_MEDALLIST.medals);
        await accountHolderPage.expectOnlyCompetitionEntered(SEEDED_MEDALLIST.competitionName, SEEDED_MEDALLIST.medals);
      });
    },
  );
});
