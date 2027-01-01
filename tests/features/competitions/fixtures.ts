import { mockCompetitionSummaries, mockCompetitionSummariesServerError } from './mocks';
import { OWN_COMPETITION_ENTRANT, withOwnCompetition, type OwnCompetition } from './own-competition';
import { useSignUpsInBrowser, type SignUpsInBrowser } from './sign-ups-ui';
import { useSignUps } from './sign-ups';
import { SEEDED_COACH } from './seeded';
import { signInLocalOrganiser, withLocalAccount, type LocalAccount, type LocalOrganiser } from '@api/support';
import { CompetitionCopyPage } from '@ui/pages/competitions/competition-copy.page';
import { CompetitionAdminPage } from '@ui/pages/competitions/competition-admin.page';
import { CompetitionPage } from '@ui/pages/competitions/competition.page';
import { CompetitionsPage } from '@ui/pages/competitions/competitions.page';
import { CompetitorSignInPage } from '@ui/pages/competitions/competitor-sign-in.page';
import { MySignUpsPage } from '@ui/pages/competitions/my-sign-ups.page';
import { SignUpCompletePage } from '@ui/pages/competitions/sign-up-complete.page';
import { SignUpPage } from '@ui/pages/competitions/sign-up.page';
import { test as core } from '@ui/fixtures';
import { ALL_FEATURES_ENABLED } from '@ui/fixtures/feature-flags.fixture';
import { mockFixture } from '@ui/fixtures/mock-fixture';
import { pageFixture } from '@ui/fixtures/page-fixture';

export type CompetitionsUiFixtures = {
  competitionPage: CompetitionPage;
  competitionAdminPage: CompetitionAdminPage;
  competitionCopyPage: CompetitionCopyPage;
  competitionsPage: CompetitionsPage;
  competitorSignInPage: CompetitorSignInPage;
  signUpPage: SignUpPage;
  signUpCompletePage: SignUpCompletePage;
  mySignUpsPage: MySignUpsPage;
  mockCompetitionSummaries: (body: unknown) => Promise<void>;
  mockCompetitionSummariesServerError: () => Promise<void>;
  /**
   * Thin alias of the shared `account` fixture (`@ui/fixtures`), so the competitions specs keep their wording: the
   * competitor is the account the test owns, signed in, with `accountProfile` saved, deleted afterwards.
   */
  competitor: LocalAccount;
  /** How many places `ownCompetition` has; no limit unless set. */
  competitionPlaces: number | undefined;
  /** The seeded location that hosts `ownCompetition`; BJJ Éire unless set. */
  competitionLocationId: string | undefined;
  /** The seeded coach, signed in on the browser. Never use it with `organiser`: they share the browser's one cookie. */
  coach: LocalOrganiser;
  /** A published competition the test made, open for sign-up; cancelled afterwards, which refunds its paid sign-ups. */
  ownCompetition: OwnCompetition;
  /** For `@stripe-paid` specs: the competitor's sign-ups on `ownCompetition`, started in the page or the API and paid at Stripe. */
  signUps: SignUpsInBrowser;
  /** For `@stripe-paid` specs: another competitor takes a place in `ownCompetition` and holds it, unpaid, until teardown. */
  rivalTakesPlace: () => Promise<void>;
};

export const test = core.extend<CompetitionsUiFixtures>({
  competitor: ({ account }, use) => use(account),
  competitionPage: pageFixture(CompetitionPage),
  competitionAdminPage: pageFixture(CompetitionAdminPage),
  competitionCopyPage: pageFixture(CompetitionCopyPage),
  competitionsPage: pageFixture(CompetitionsPage),
  competitorSignInPage: pageFixture(CompetitorSignInPage),
  signUpPage: pageFixture(SignUpPage),
  signUpCompletePage: pageFixture(SignUpCompletePage),
  mySignUpsPage: pageFixture(MySignUpsPage),
  // After `competitor`, so the competition is cancelled before the account is deleted (an active sign-up blocks that).
  competitionPlaces: [undefined, { option: true }],
  competitionLocationId: [undefined, { option: true }],
  coach: async ({ page }, use) => {
    const coach = await signInLocalOrganiser(page.context().request, SEEDED_COACH.email);
    if (coach.staff.email !== SEEDED_COACH.email) throw new Error(`Local sign-in returned ${coach.staff.email}`);
    await use(coach);
  },
  ownCompetition: ({ playwright, competitionPlaces, competitionLocationId, competitor: _competitor }, use) =>
    withOwnCompetition(playwright, use, { places: competitionPlaces, locationId: competitionLocationId }),
  signUps: ({ page, playwright, ownCompetition, competitor }, use) =>
    useSignUpsInBrowser({ page, playwright, competition: ownCompetition, competitor }, use),
  // The rival's hold is released before their account is deleted, and both before the competition is cancelled.
  rivalTakesPlace: ({ playwright, ownCompetition }, use) =>
    withLocalAccount(playwright, OWN_COMPETITION_ENTRANT, rival =>
      useSignUps(playwright, ownCompetition, rival, signUps =>
        use(async () => {
          await signUps.start(ownCompetition.divisions[1]);
        }),
      ),
    ),
  mockCompetitionSummaries: mockFixture(mockCompetitionSummaries),
  mockCompetitionSummariesServerError: mockFixture(mockCompetitionSummariesServerError),
});

/**
 * Option values every competitions spec runs with — each of them calls
 * `test.use(competitionsTestConfig)`. `Competitions` is pinned on so the featured section, the competition
 * pages and the account entry never depend on the environment's flag fetch; a spec that needs the flag
 * off in the browser sets it to `false` in its own `featureFlagOverrides`. `Booking` is pinned off because it adds
 * "Try a class" to the navigation (gym `#9244`) and some environments have it on.
 * Put anything the whole feature needs here (`viewport`, `colorScheme`,
 * `featureFlagOverrides`, `timezoneId`, …) and every competitions spec picks it up
 * without being edited. The type is derived from this feature's own `test`, so
 * it accepts the core options plus any option this file later declares.
 */
export const competitionsTestConfig: Parameters<typeof test.use>[0] = {
  featureFlagOverrides: { ...ALL_FEATURES_ENABLED, Competitions: true, Booking: false },
};

export { expect } from '@ui/fixtures';
