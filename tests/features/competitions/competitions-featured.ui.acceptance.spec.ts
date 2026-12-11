// spec: specs/features/competitions.md
// seed: tests/agents/seed.spec.ts
import { test, competitionsTestConfig } from './fixtures';
import { emptyPage } from '../common/testdata/mocks/empty-page';
import { SEEDED_FEATURED_COMPETITIONS } from './seeded';
import { squash } from '@squash/annotations';

test.use(competitionsTestConfig);

test.describe(
  'Competitions featured BJJ Éire UI acceptance',
  { tag: ['@competitions', '@ui', '@desktop', '@squash'] },
  () => {
    test(
      'visitor should see upcoming BJJ Éire competitions when opening Competitions',
      {
        tag: ['@smoke', '@acceptance', '@competitions-on'],
        annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ competitionsPage }) => {
        await test.step('When a visitor opens Competitions', async () => {
          await competitionsPage.goTo();
        });

        await test.step('Then a "BJJ Éire competitions" section is shown with its intro line', async () => {
          await competitionsPage.expectFeaturedSection();
        });

        await test.step('And it shows the three seeded BJJ Éire competitions, earliest day first', async () => {
          await competitionsPage.expectFeaturedOrder(SEEDED_FEATURED_COMPETITIONS.map(c => c.name));
        });

        await test.step('And each card shows its day, venue, fee in euro and five divisions', async () => {
          for (const featured of SEEDED_FEATURED_COMPETITIONS) {
            await competitionsPage.expectFeaturedDetails(featured);
          }
        });

        await test.step('And the cards say Open, Not open yet and Closed respectively', async () => {
          for (const featured of SEEDED_FEATURED_COMPETITIONS) {
            await competitionsPage.expectFeaturedStatus(featured.name, featured.status);
          }
        });
      },
    );

    test(
      'visitor should see the BJJ Éire logo at the top of each featured competition card',
      {
        tag: ['@acceptance', '@competitions-on'],
        annotation: squash({ weight: 'low', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ competitionsPage }) => {
        await test.step('When a visitor opens Competitions', async () => {
          await competitionsPage.goTo();
        });

        await test.step('Then each of the three seeded featured cards shows the BJJ Éire logo above its name', async () => {
          for (const featured of SEEDED_FEATURED_COMPETITIONS) {
            await competitionsPage.expectFeaturedLogoAboveName(featured.name);
          }
        });

        await test.step('And the logo has loaded (it is not a broken image)', async () => {
          for (const featured of SEEDED_FEATURED_COMPETITIONS) {
            await competitionsPage.expectFeaturedLogoLoaded(featured.name);
          }
        });

        await test.step("And the card's accessible name is still just the competition's name", async () => {
          for (const featured of SEEDED_FEATURED_COMPETITIONS) {
            await competitionsPage.expectFeaturedCardNamed(featured.name);
          }
        });
      },
    );

    test(
      'visitor should be told no competitions are coming up when no BJJ Éire competition is upcoming',
      {
        tag: ['@acceptance', '@competitions-on'],
        annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ mockCompetitionSummaries, competitionsPage }) => {
        await test.step('Given no BJJ Éire competition is upcoming', async () => {
          await mockCompetitionSummaries(emptyPage);
        });

        await test.step('When a visitor opens Competitions', async () => {
          await competitionsPage.goToAwaitingFeatured();
        });

        await test.step('Then the page says "No Competitions Found" and that none are coming up right now', async () => {
          await competitionsPage.expectNoCompetitionsMessage();
        });

        await test.step('And there is no "BJJ Éire competitions" section', async () => {
          await competitionsPage.expectNoFeaturedSection();
        });
      },
    );

    test(
      'visitor should see an error with a way to retry when BJJ Éire competitions cannot be loaded',
      {
        tag: ['@acceptance', '@competitions-on'],
        annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ mockCompetitionSummariesServerError, competitionsPage }) => {
        await test.step('Given BJJ Éire competitions fail to load', async () => {
          await mockCompetitionSummariesServerError();
        });

        await test.step('When a visitor opens Competitions', async () => {
          await competitionsPage.goToAwaitingFeatured();
        });

        await test.step('Then the page says the competitions could not be loaded and offers Retry', async () => {
          await competitionsPage.expectLoadError();
        });

        await test.step('And there is no "BJJ Éire competitions" section', async () => {
          await competitionsPage.expectNoFeaturedSection();
        });
      },
    );
  },
);
