// spec: specs/features/competitions.md
// seed: tests/agents/seed.spec.ts
import { test, expect, competitionsTestConfig } from './fixtures';
import { newCompetitionIdentity } from './own-competition';
import { SEEDED_FEATURED_COMPETITIONS, SEEDED_HOME_LOCATION } from './seeded';
import { cancelCompetition, listAdminCompetitions } from '@api/features/competitions/competition-admin.service';
import { featureSwitchedOnGiven } from '@api/support';
import { COMPETITION_ADMIN_COPY } from '@ui/pages/competitions/competitions.constants';
import { squash } from '@squash/annotations';

test.use(competitionsTestConfig);

test.describe(
  'BJJ Éire competition management UI acceptance',
  { tag: ['@competitions', '@competitions-on', '@ui', '@desktop', '@squash'] },
  () => {
    const givenSwitchedOn = featureSwitchedOnGiven('Competitions');

    test(
      'organiser should manage BJJ Éire competitions at the competitions admin address',
      {
        tag: ['@acceptance', '@local-sign-in'],
        annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ organiser, page, competitionAdminPage, competitionsPage, headerSection }) => {
        // The organiser's list shows the first 100, latest day first, then by name, and cancelled competitions stay on it.
        // This name and day sort after the seeded ones, so runs never push those off, and before the paid specs' `PW …`.
        const { name, slug } = newCompetitionIdentity('Listed PW');
        try {
          await test.step('Given the organiser is signed in with the local organiser sign-in', () => {
            givenSwitchedOn();
            expect(organiser.token).toBeTruthy();
          });

          await test.step('When the organiser opens `/admin/competitions`', async () => {
            await competitionAdminPage.goToSignedIn();
          });

          await test.step('And creates a draft and publishes it', async () => {
            await competitionAdminPage.createAndPublish({
              locationName: SEEDED_HOME_LOCATION.name,
              name,
              slug,
              date: '2035-06-02',
              entryFee: '25',
              opensAt: '2035-05-01T10:00',
              closesAt: '2035-05-20T10:00',
              division: {
                discipline: 'Gi',
                gender: 'Male',
                ageCategory: 'Adult',
                belt: 'White',
                weightClass: '-76 kg',
              },
            });
          });

          await test.step('Then the list shows each seeded upcoming competition and the new one as published', async () => {
            await competitionAdminPage.goToSignedIn();
            for (const listed of [...SEEDED_FEATURED_COMPETITIONS.map(seeded => seeded.name), name]) {
              await competitionAdminPage.expectListed(listed, COMPETITION_ADMIN_COPY.published);
            }
          });

          await test.step('And the published one appears in the featured section on Competitions', async () => {
            await competitionsPage.goTo();
            await competitionsPage.expectFeaturedStatus(name, 'Not open yet');
          });

          await test.step('And no navigation entry leads straight to the competition management screens', async () => {
            await headerSection.expectAdminLink();
            await headerSection.expectNoEntryUnder(COMPETITION_ADMIN_COPY.route);
          });
        } finally {
          const api = page.context().request;
          const created = (await listAdminCompetitions(api, organiser.authHeaders)).find(c => c.slug === slug);
          if (created) await cancelCompetition(api, organiser.authHeaders, created.id);
        }
      },
    );
  },
);
