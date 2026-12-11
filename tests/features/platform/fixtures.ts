import type { APIRequestContext } from '@playwright/test';
import { newLocalApiContext } from '@api/support';
import { CompetitionHostingPage } from '@ui/pages/platform/competition-hosting.page';
import { LocationsAdminPage } from '@ui/pages/platform/locations-admin.page';
import { PlatformPage } from '@ui/pages/platform/platform.page';
import { test as core } from '@ui/fixtures';
import { ALL_FEATURES_ENABLED } from '@ui/fixtures/feature-flags.fixture';
import { pageFixture } from '@ui/fixtures/page-fixture';

export type PlatformUiFixtures = {
  platformPage: PlatformPage;
  locationsAdminPage: LocationsAdminPage;
  competitionHostingPage: CompetitionHostingPage;
  /** An API context for the organiser's own calls (setup, reading back, clean-up); pair it with `organiser.authHeaders`. */
  organiserApi: APIRequestContext;
};

export const test = core.extend<PlatformUiFixtures>({
  platformPage: pageFixture(PlatformPage),
  locationsAdminPage: pageFixture(LocationsAdminPage),
  competitionHostingPage: pageFixture(CompetitionHostingPage),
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
 * this only names it. A spec that needs a flag off sets it in its own `featureFlagOverrides`.
 */
export const platformTestConfig: Parameters<typeof test.use>[0] = {
  featureFlagOverrides: { ...ALL_FEATURES_ENABLED, Competitions: true, Merch: true },
};

export { expect } from '@ui/fixtures';
