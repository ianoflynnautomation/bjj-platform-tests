// spec: specs/features/competitions.md
// seed: tests/agents/seed.spec.ts
import { test, competitionsTestConfig } from './fixtures';
import { SEEDED_FEATURED_COMPETITIONS } from './seeded';
import { expectNoSidewaysScroll } from '@ui/support/layout';
import { squash } from '@squash/annotations';

test.use(competitionsTestConfig);

test.describe(
  'Competitions featured BJJ Éire UI acceptance: on a phone',
  { tag: ['@competitions', '@ui', '@mobile', '@squash'] },
  () => {
    test(
      'visitor should see the featured BJJ Éire competitions fit a phone',
      {
        tag: ['@smoke', '@acceptance', '@competitions-on'],
        annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ page, competitionsPage }) => {
        await test.step('When the visitor opens Competitions', async () => {
          await competitionsPage.goTo();
        });

        await test.step('Then the featured BJJ Éire competitions are shown, earliest day first', async () => {
          await competitionsPage.expectFeaturedOrder(SEEDED_FEATURED_COMPETITIONS.map(c => c.name));
        });

        await test.step('And the page does not scroll sideways', async () => {
          await expectNoSidewaysScroll(page);
        });
      },
    );
  },
);
