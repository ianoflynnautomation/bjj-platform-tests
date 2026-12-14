// spec: specs/features/platform.md
// seed: tests/agents/seed.spec.ts
import { faker } from '@faker-js/faker';
import { featureSwitchedOnGiven } from '@api/support';
import { COMPETITION_LIFECYCLE } from '@ui/pages/platform/competition-hosting.page';
import { ADMIN_ROLES } from '@ui/pages/platform/admin-roles.page';
import { test, platformTestConfig } from './fixtures';
import { SEEDED_BOOTSTRAP_LOCATION } from './seeded';

// Spec 007 slice 5: the first owner signs in and every admin task still works. The test creates one competition
// and cancels it as its last step; the clean-up cancels it again if the test stopped early (cancelling is idempotent).
test.use(platformTestConfig);

const TOKEN_LENGTH = 10;
const token = (): string => faker.string.alphanumeric({ length: TOKEN_LENGTH, casing: 'lower' });

test.describe('Platform first owner UI acceptance', { tag: ['@platform', '@ui', '@desktop'] }, () => {
  const givenSwitchedOn = featureSwitchedOnGiven('Competitions');

  test(
    'organiser should sign in as the first owner and still run a competition',
    { tag: ['@acceptance', '@competitions-on', '@local-sign-in'] },
    async ({ organiser: _organiser, competitionCleanup, adminRolesPage, competitionHostingPage }) => {
      const run = token();

      await test.step('Given competitions are switched on', () => {
        givenSwitchedOn();
      });

      await test.step('When the organiser signs in as the first owner (local sign-in with no email)', async () => {
        await adminRolesPage.openAdminArea();
      });

      await test.step('And creates, publishes and then cancels a competition', async () => {
        await competitionHostingPage.goTo();
        const id = await competitionHostingPage.createDraft({
          locationName: SEEDED_BOOTSTRAP_LOCATION.name,
          name: `PW ${run}`,
          slug: `pw-${run}`,
          date: '2035-06-02',
          entryFee: '25',
          venueName: 'PW Hall',
          venueAddress: '1 Main Street',
          opensAt: '2035-03-01T10:00',
          closesAt: '2035-04-01T10:00',
        });
        competitionCleanup.track(id);
        await competitionHostingPage.awaitStatus(COMPETITION_LIFECYCLE.draft);
        await competitionHostingPage.addDivisionAndSave({
          discipline: 'Gi',
          gender: 'Male',
          ageCategory: 'Adult',
          belt: 'White',
          weightClass: '-76 kg',
        });
        await competitionHostingPage.publish();
        await competitionHostingPage.awaitStatus(COMPETITION_LIFECYCLE.published);
        await competitionHostingPage.cancelAndConfirm();
        await competitionHostingPage.awaitStatus(COMPETITION_LIFECYCLE.cancelled);
      });

      await test.step("Then the admin area shows the owner's tabs, including Staff", async () => {
        await adminRolesPage.expectTabsOffer(ADMIN_ROLES.staffTab, []);
      });

      await test.step('And each step succeeds', async () => {
        await competitionHostingPage.expectLifecycleReached([
          COMPETITION_LIFECYCLE.draft,
          COMPETITION_LIFECYCLE.published,
          COMPETITION_LIFECYCLE.cancelled,
        ]);
        await competitionHostingPage.expectCancelNotice();
      });
    },
  );
});
