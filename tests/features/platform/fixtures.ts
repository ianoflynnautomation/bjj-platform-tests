import { faker } from '@faker-js/faker';
import type { APIRequestContext } from '@playwright/test';
import {
  newLocalApiContext,
  signInLocalAccount,
  signInLocalOrganiser,
  type LocalOrganiser,
  type LocalSession,
} from '@api/support';
import { AccountHolderPage } from '@ui/pages/platform/account-holder.page';
import { AdminRolesPage } from '@ui/pages/platform/admin-roles.page';
import { CompetitionHostingPage } from '@ui/pages/platform/competition-hosting.page';
import { FeaturesAdminPage } from '@ui/pages/platform/features-admin.page';
import { LocationsAdminPage } from '@ui/pages/platform/locations-admin.page';
import { PlatformPage } from '@ui/pages/platform/platform.page';
import { StaffAdminPage } from '@ui/pages/platform/staff-admin.page';
import { SWITCH_LIST } from '@ui/pages/platform/platform.constants';
import { test as core } from '@ui/fixtures';
import { failureMockFixtures, type FailureMocks } from '@ui/fixtures/failure.fixture';
import { ALL_FEATURES_ENABLED } from '@ui/fixtures/feature-flags.fixture';
import { pageFixture } from '@ui/fixtures/page-fixture';
import {
  cancelDraftCompetition,
  createDraftCompetition,
  type StaffTestCompetition,
} from '@api/features/platform/platform-competitions.service';
import {
  SEEDED_BOOTSTRAP_LOCATION,
  SEEDED_COACH_LOGIN,
  SEEDED_FRONT_DESK_LOGIN,
  SEEDED_MANAGER_LOGIN,
  SEEDED_MEDALLIST,
  SEEDED_OWNER_LOGIN,
} from './seeded';

/** Fails the fixture when local sign-in did not return the seeded login the test is written for. */
function requireLogin(who: LocalOrganiser, email: string): LocalOrganiser {
  if (who.staff.email !== email) throw new Error(`Local sign-in returned ${who.staff.email}, expected ${email}`);
  return who;
}

/** Cancels the competitions a test registered, each on its own, so one failure does not leave the others behind. */
export type CompetitionCleanup = Readonly<{ track: (id: string) => void }>;

/** The failure mocks break the switch list, the one request every page load makes. */
export type PlatformUiFixtures = FailureMocks & {
  platformPage: PlatformPage;
  locationsAdminPage: LocationsAdminPage;
  competitionHostingPage: CompetitionHostingPage;
  staffAdminPage: StaffAdminPage;
  featuresAdminPage: FeaturesAdminPage;
  adminRolesPage: AdminRolesPage;
  accountHolderPage: AccountHolderPage;
  /** A session for the seeded medallist (the athlete sign-in). Read-only: no platform test saves or deletes that account. */
  medallistSession: LocalSession;
  /** An API context for the organiser's own calls (setup, reading back, clean-up); pair it with `organiser.authHeaders`. */
  organiserApi: APIRequestContext;
  /** Registers a competition the test created; it is cancelled afterwards (cancel is idempotent), each id on its own. */
  competitionCleanup: CompetitionCleanup;
  /**
   * The seeded manager, signed in on the browser context (their refresh cookie is in the browser). Owns no record.
   * `organiser`, `manager`, `coach` and `frontDesk` share the browser's one cookie jar, so a test uses only one of them.
   */
  manager: LocalOrganiser;
  /** The seeded front desk, signed in on the browser context (their refresh cookie is in the browser). Owns no record. Mutually exclusive with `organiser` and `manager`. */
  frontDesk: LocalOrganiser;
  /** The seeded coach, signed in on the browser context. Owns no record. Mutually exclusive with the other browser logins. */
  coach: LocalOrganiser;
  /** A draft competition at the bootstrap location, created by the owner and cancelled afterwards. */
  draftCompetition: StaffTestCompetition;
  /** The earliest-created non-removed owner (the seeded owner: the fixture fails otherwise), signed in on a separate API context only: the browser stays as it is. For setup and reading back. */
  owner: LocalOrganiser;
};

export const test = core.extend<PlatformUiFixtures>({
  platformPage: pageFixture(PlatformPage),
  ...failureMockFixtures(SWITCH_LIST.route),
  locationsAdminPage: pageFixture(LocationsAdminPage),
  competitionHostingPage: pageFixture(CompetitionHostingPage),
  staffAdminPage: pageFixture(StaffAdminPage),
  featuresAdminPage: pageFixture(FeaturesAdminPage),
  adminRolesPage: pageFixture(AdminRolesPage),
  accountHolderPage: pageFixture(AccountHolderPage),
  medallistSession: async ({ playwright }, use) => {
    const context = await newLocalApiContext(playwright);
    try {
      await use(await signInLocalAccount(context, SEEDED_MEDALLIST.email));
    } finally {
      await context.dispose();
    }
  },
  manager: async ({ page }, use) => {
    await use(
      requireLogin(
        await signInLocalOrganiser(page.context().request, SEEDED_MANAGER_LOGIN.email),
        SEEDED_MANAGER_LOGIN.email,
      ),
    );
  },
  frontDesk: async ({ page }, use) => {
    await use(
      requireLogin(
        await signInLocalOrganiser(page.context().request, SEEDED_FRONT_DESK_LOGIN.email),
        SEEDED_FRONT_DESK_LOGIN.email,
      ),
    );
  },
  coach: async ({ page }, use) => {
    await use(
      requireLogin(
        await signInLocalOrganiser(page.context().request, SEEDED_COACH_LOGIN.email),
        SEEDED_COACH_LOGIN.email,
      ),
    );
  },
  draftCompetition: async ({ organiserApi, owner }, use) => {
    const run = faker.string.alphanumeric({ length: 10, casing: 'lower' });
    const created = await createDraftCompetition(organiserApi, owner.authHeaders, {
      slug: `pw-desk-${run}`,
      locationId: SEEDED_BOOTSTRAP_LOCATION.id,
      name: `PW desk ${run}`,
      description: `Created by an acceptance test (${run}).`,
      date: '2035-06-02',
      venue: { venue: 'PW Hall', address: '1 Main Street' },
      entryFeeCents: 2500,
      registrationOpensAt: '2035-03-01T15:00:00Z',
      registrationClosesAt: '2035-04-01T14:00:00Z',
      divisions: [{ discipline: 'GI', gender: 'MALE', ageCategory: 'ADULT', belt: 'WHITE', weightClass: '-76 kg' }],
    });
    try {
      await use(created);
    } finally {
      await cancelDraftCompetition(organiserApi, owner.authHeaders, created.id);
    }
  },
  owner: async ({ organiserApi }, use) => {
    await use(requireLogin(await signInLocalOrganiser(organiserApi), SEEDED_OWNER_LOGIN.email));
  },
  organiser: async ({ organiser }, use) => {
    await use(requireLogin(organiser, SEEDED_OWNER_LOGIN.email));
  },
  competitionCleanup: async ({ organiserApi, owner }, use) => {
    const ids: string[] = [];
    try {
      await use({ track: id => void ids.push(id) });
    } finally {
      const failures: unknown[] = [];
      for (const id of ids) {
        try {
          await cancelDraftCompetition(organiserApi, owner.authHeaders, id);
        } catch (error) {
          failures.push(error);
        }
      }
      if (failures.length > 0) throw new AggregateError(failures, `Could not cancel ${failures.length} competition(s)`);
    }
  },
  organiserApi: async ({ playwright }, use) => {
    const context = await newLocalApiContext(playwright);
    try {
      await use(context);
    } finally {
      await context.dispose();
    }
  },
});

/**
 * Option values every platform spec runs with — each of them calls `test.use(platformTestConfig)`. The platform's
 * journeys need the stack's flag set, BJJ Éire competitions and merch both on, which the core fixtures also pin, so
 * this only names it. Booking is pinned off because it adds "Try a class" to the header, and an environment may have it
 * on. A spec that needs another flag off sets it in its own `featureFlagOverrides`.
 */
export const platformTestConfig: Parameters<typeof test.use>[0] = {
  featureFlagOverrides: { ...ALL_FEATURES_ENABLED, Competitions: true, Merch: true, Booking: false },
};

export { expect } from '@ui/fixtures';
