// spec: specs/features/platform.md
// seed: tests/agents/seed.spec.ts
import { faker } from '@faker-js/faker';
import { createDraftCompetition, requestReadCompetition } from '@api/features/platform/platform-competitions.service';
import { featureSwitchedOnGiven, ProblemType, expectProblem } from '@api/support';
import { expect, test, platformTestConfig } from './fixtures';
import { SEEDED_BOOTSTRAP_LOCATION, SEEDED_NEW_YORK_LOCATION } from './seeded';

// Spec 007 slice 5: a manager works inside their own locations. The test creates one competition at each of two
// locations and cancels both afterwards.
test.use(platformTestConfig);

const TOKEN_LENGTH = 10;
const token = (): string => faker.string.alphanumeric({ length: TOKEN_LENGTH, casing: 'lower' });

// The admin list is one page of 100, newest day first and then by name, and every run leaves cancelled `PW` competitions
// behind. Each run therefore dates its competitions later than any earlier run's and than every other test's (2035): two
// days per calendar day since 2026, from 2040, with the away one a day after the home one. If scoping broke, the away
// competition would head the list, so its absence proves the filter, and the home one is always on page 1.
const MS_PER_DAY = 86_400_000;
const FIRST_DAY_MS = Date.parse('2026-01-01T00:00:00Z');
const BASE_DAY_MS = Date.parse('2040-01-01T00:00:00Z');
const ISO_DATE_LENGTH = 10;
const dayAfterBase = (days: number): string =>
  new Date(BASE_DAY_MS + days * MS_PER_DAY).toISOString().slice(0, ISO_DATE_LENGTH);
const runDates = (): { home: string; away: string } => {
  const today = Math.floor((Date.now() - FIRST_DAY_MS) / MS_PER_DAY);
  return { home: dayAfterBase(2 * today), away: dayAfterBase(2 * today + 1) };
};

const competitionAt = (locationId: string, run: string, place: string, date: string) => ({
  slug: `pw-${place}-${run}`,
  locationId,
  name: `PW ${place} ${run}`,
  description: `Created by an acceptance test (${run}).`,
  date,
  venue: { venue: 'PW Hall', address: '1 Main Street' },
  entryFeeCents: 2500,
  registrationOpensAt: '2035-03-01T15:00:00Z',
  registrationClosesAt: '2035-04-01T14:00:00Z',
  divisions: [{ discipline: 'GI', gender: 'MALE', ageCategory: 'ADULT', belt: 'WHITE', weightClass: '-76 kg' }],
});

test.describe('Platform staff scope UI acceptance', { tag: ['@platform', '@ui', '@desktop'] }, () => {
  const givenSwitchedOn = featureSwitchedOnGiven('Competitions');

  test(
    "manager should see only their own location's competitions and be refused another location's",
    { tag: ['@acceptance', '@competitions-on', '@local-sign-in'] },
    async ({ manager, owner, organiserApi, competitionCleanup, competitionHostingPage, locationsAdminPage }) => {
      const run = token();
      const dates = runDates();

      await test.step('Given competitions are switched on', () => {
        givenSwitchedOn();
      });

      const own = competitionAt(SEEDED_BOOTSTRAP_LOCATION.id, run, 'home', dates.home);
      const other = competitionAt(SEEDED_NEW_YORK_LOCATION.id, run, 'away', dates.away);
      let otherId = '';

      await test.step("And competitions exist at the manager's location and at another location", async () => {
        const home = await createDraftCompetition(organiserApi, owner.authHeaders, own);
        competitionCleanup.track(home.id);
        const away = await createDraftCompetition(organiserApi, owner.authHeaders, other);
        competitionCleanup.track(away.id);
        otherId = away.id;
      });

      await test.step('When `manager@bjjeire.test` opens the admin competitions list', async () => {
        await competitionHostingPage.openList();
      });

      const refusal =
        await test.step("And a client with the manager's token opens the other location's competition", async () => {
          return requestReadCompetition(organiserApi, manager.authHeaders, otherId);
        });

      await test.step("Then the list holds only competitions at the manager's location", async () => {
        await competitionHostingPage.expectListed(own.name);
        await competitionHostingPage.expectNotListed(other.name);
      });

      await test.step('And the other competition is refused 403 `urn:bjjeire:forbidden` with `reason` `location`', async () => {
        await expectProblem(refusal, 403, ProblemType.Forbidden);
        expect(await refusal.json()).toMatchObject({ reason: 'location' });
      });

      await test.step("And Locations lists the manager's location with no add, edit or close control", async () => {
        await locationsAdminPage.goTo();
        await locationsAdminPage.expectOnlyLocation(SEEDED_BOOTSTRAP_LOCATION.name);
        await locationsAdminPage.expectNoManageControls();
      });
    },
  );
});
