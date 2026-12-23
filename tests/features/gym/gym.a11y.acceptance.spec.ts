// spec: specs/features/gym.md
// seed: tests/agents/seed.spec.ts
import { featureSwitchedOnGiven } from '@api/support';
import { TIMEOUTS } from '@shared/config/timeouts';
import { squash } from '@squash/annotations';
import { expectNoWcagViolations } from '@ui/support';
import { gymTestConfig, test } from './fixtures';
import { SEEDED_JOIN_PLAN_NAMES, SEEDED_TRIAL_CLASS_NAMES } from './seeded';

test.use(gymTestConfig);

// The `a11y` project scans in the dark theme and `a11y-light` in the light theme (`npm run test:a11y` runs both).
test.describe('Gym accessibility acceptance', { tag: ['@gym', '@a11y', '@desktop', '@squash'] }, () => {
  // Read from the environment, not pinned: both pages load real seeded data.
  const expectGymExtrasOn = featureSwitchedOnGiven('Booking', 'Billing');

  test.beforeEach(() => {
    expectGymExtrasOn();
  });

  test(
    'visitor should find no accessibility violations on the trial class page',
    {
      tag: ['@acceptance', '@gym-extras-on'],
      annotation: squash({
        weight: 'medium',
        status: 'work in progress',
        nature: 'non functional',
        type: 'regression',
      }),
    },
    async ({ page, trialPage }) => {
      test.setTimeout(TIMEOUTS.max);

      await test.step('Given a seeded class is open for a trial this week', () => {
        // Seeded weekly classes; the page wait below proves at least one is offered.
      });

      await test.step('When a visitor opens the trial class page', async () => {
        await trialPage.open();
        await trialPage.waitUntilAClassIsListed(SEEDED_TRIAL_CLASS_NAMES);
      });

      await test.step('Then the trial class page has no accessibility violations', async () => {
        await expectNoWcagViolations(page);
      });
    },
  );

  test(
    'visitor should find no accessibility violations on the join page',
    {
      tag: ['@acceptance', '@gym-extras-on'],
      annotation: squash({
        weight: 'medium',
        status: 'work in progress',
        nature: 'non functional',
        type: 'regression',
      }),
    },
    async ({ page, joinPage }) => {
      test.setTimeout(TIMEOUTS.max);

      await test.step('Given Billing is on and a plan is open to join', () => {
        // Seeded plans; the page wait below proves they are offered.
      });

      await test.step('When a visitor opens the join page', async () => {
        await joinPage.open();
        await joinPage.waitUntilPlansListed(SEEDED_JOIN_PLAN_NAMES);
      });

      await test.step('Then the join page has no accessibility violations', async () => {
        await expectNoWcagViolations(page);
      });
    },
  );
});
