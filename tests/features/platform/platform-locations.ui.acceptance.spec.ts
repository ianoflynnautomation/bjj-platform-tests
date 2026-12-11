// spec: specs/features/platform.md
// seed: tests/agents/seed.spec.ts
import { faker } from '@faker-js/faker';
import {
  cancelCompetition,
  createCompetition,
  getAdminCompetition,
  publishCompetition,
} from '@api/features/competitions/competition-admin.service';
import { closeLocation, listLocations } from '@api/features/organisation/organisation.service';
import { featureSwitchedOnGiven, signInLocalOrganiser } from '@api/support';
import { expect, test, platformTestConfig } from './fixtures';
import { SEEDED_NEW_YORK_LOCATION } from './seeded';

// Spec 007 slice 4: locations. Every record a test adds is taken off the site again: a location is closed (it cannot
// be deleted) and a competition cancelled.
test.use(platformTestConfig);

const TOKEN_LENGTH = 10;
const token = (): string => faker.string.alphanumeric({ length: TOKEN_LENGTH, casing: 'lower' });

// `#9111` oracle, worked out by hand: 15:00 UTC on 1 March 2035 is 10:00 EST; 14:00 UTC on 1 April 2035 is 10:00 EDT.
const NEW_YORK_WINDOW = {
  opensAt: '2035-03-01T15:00:00Z',
  closesAt: '2035-04-01T14:00:00Z',
  opensShown: '1 March 2035, 10:00',
  closesShown: '1 April 2035, 10:00',
} as const;

test.describe('Platform locations UI acceptance', { tag: ['@platform', '@ui', '@desktop'] }, () => {
  const givenSwitchedOn = featureSwitchedOnGiven('Competitions');

  test(
    'organiser should add a location and see it listed',
    { tag: ['@acceptance', '@competitions-on', '@local-sign-in'] },
    async ({ organiser, organiserApi, locationsAdminPage }) => {
      const name = `PW ${token()}`;
      try {
        await test.step('Given competitions are switched on', () => {
          givenSwitchedOn();
        });

        await test.step('And the organiser is signed in', () => {
          expect(organiser.token).toBeTruthy();
        });

        await test.step('When they open Locations and add a location with a name, street, postcode, city, country `ie`, time zone `Europe/Dublin` and currency `eur`', async () => {
          await locationsAdminPage.goTo();
          await locationsAdminPage.addLocation({
            name,
            street: '2 Quay Street',
            postcode: 'H91',
            city: 'Galway',
            country: 'ie',
            timeZone: 'Europe/Dublin',
            currency: 'eur',
          });
        });

        await test.step('Then the new location is listed', async () => {
          await locationsAdminPage.expectLocationListed(name);
        });

        await test.step('And its country is stored as `IE` and its currency as `EUR`', async () => {
          const added = (await listLocations(organiserApi, organiser.authHeaders)).find(l => l.name === name);
          expect(added, `location ${name}`).toBeDefined();
          expect(added?.address.country).toBe('IE');
          expect(added?.currency).toBe('EUR');
        });
      } finally {
        const added = (await listLocations(organiserApi, organiser.authHeaders)).find(l => l.name === name);
        if (added?.state === 'OPEN') await closeLocation(organiserApi, organiser.authHeaders, added);
      }
    },
  );

  test(
    'organiser should host a competition at a chosen location',
    { tag: ['@acceptance', '@competitions-on', '@local-sign-in'] },
    async ({ organiser, organiserApi, competitionHostingPage }) => {
      const run = token();
      let createdId: string | undefined;
      try {
        await test.step('Given competitions are switched on', () => {
          givenSwitchedOn();
        });

        await test.step('And the organiser is signed in', () => {
          expect(organiser.token).toBeTruthy();
        });

        await test.step('And the seeded location New York Open exists (`America/New_York`, USD)', async () => {
          const locations = await listLocations(organiserApi, organiser.authHeaders);
          expect(locations).toContainEqual(
            expect.objectContaining({
              id: SEEDED_NEW_YORK_LOCATION.id,
              timeZone: SEEDED_NEW_YORK_LOCATION.timeZone,
              currency: SEEDED_NEW_YORK_LOCATION.currency,
            }),
          );
        });

        await test.step('When they create a competition and choose New York Open as the hosting location', async () => {
          await competitionHostingPage.goTo();
          createdId = await competitionHostingPage.createDraft({
            locationName: SEEDED_NEW_YORK_LOCATION.name,
            name: `PW ${run}`,
            slug: `pw-${run}`,
            date: '2035-06-02',
            entryFee: '25',
            venueName: 'PW Hall',
            venueAddress: '1 Broadway, New York',
            opensAt: '2035-03-01T10:00',
            closesAt: '2035-04-01T10:00',
          });
        });

        const saved = await getAdminCompetition(organiserApi, organiser.authHeaders, createdId ?? '');

        await test.step('Then the saved competition names that location', () => {
          expect(saved.locationId).toBe(SEEDED_NEW_YORK_LOCATION.id);
        });

        await test.step('And its currency is USD', () => {
          expect(saved.currency).toBe(SEEDED_NEW_YORK_LOCATION.currency);
        });
      } finally {
        if (createdId) await cancelCompetition(organiserApi, organiser.authHeaders, createdId);
      }
    },
  );

  test(
    "visitor should see a competition's sign-up times in its location's time zone",
    { tag: ['@acceptance', '@competitions-on', '@local-sign-in'] },
    async ({ organiserApi, platformPage }) => {
      // The organiser signs in through the API only: the browser stays a visitor.
      const organiser = await signInLocalOrganiser(organiserApi);
      const run = token();
      const created = await createCompetition(organiserApi, organiser.authHeaders, {
        slug: `pw-${run}`,
        locationId: SEEDED_NEW_YORK_LOCATION.id,
        name: `PW ${run}`,
        description: `Created by an acceptance test (${run}).`,
        date: '2035-06-02',
        venue: { venue: 'PW Hall', address: '1 Broadway, New York' },
        entryFeeCents: 2500,
        registrationOpensAt: NEW_YORK_WINDOW.opensAt,
        registrationClosesAt: NEW_YORK_WINDOW.closesAt,
        divisions: [{ discipline: 'GI', gender: 'MALE', ageCategory: 'ADULT', belt: 'WHITE', weightClass: '-76 kg' }],
      });
      try {
        await test.step('Given competitions are switched on', () => {
          givenSwitchedOn();
        });

        await test.step('And a published competition is hosted at the seeded New York location', async () => {
          await publishCompetition(organiserApi, organiser.authHeaders, created.id);
        });

        await test.step('When a visitor opens that competition', async () => {
          await platformPage.openCompetitionPage(created.slug);
        });

        await test.step('Then the registration window is shown in `America/New_York`', async () => {
          await platformPage.expectRegistrationWindow(
            NEW_YORK_WINDOW.opensShown,
            NEW_YORK_WINDOW.closesShown,
            SEEDED_NEW_YORK_LOCATION.timeZone,
          );
        });

        await test.step('And the window is labelled `America/New_York`', async () => {
          await platformPage.expectRegistrationWindow(
            NEW_YORK_WINDOW.opensShown,
            NEW_YORK_WINDOW.closesShown,
            SEEDED_NEW_YORK_LOCATION.timeZone,
          );
        });

        await test.step('And it is not labelled Irish time', async () => {
          await platformPage.expectRegistrationWindowNotIrishTime();
        });
      } finally {
        await cancelCompetition(organiserApi, organiser.authHeaders, created.id);
      }
    },
  );
});
