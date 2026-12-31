import { type BillingOffLocation, createBillingOffLocation } from '@api/features/organisation/billing-off-location';
import { InsightsGym, isNearLocationMidnight, withInsightsGym } from '@api/features/insights/insights-gym.service';
import { TIMEOUTS } from '@shared/config/timeouts';
import { BILLING_OFF_UI_PROJECT } from '@ui/config/playwright';
import { expect, test as core } from '@ui/fixtures';
import { pageFixture } from '@ui/fixtures/page-fixture';
import { AttendancePatternsPage } from '@ui/pages/insights/attendance-patterns.page';
import { InsightsDashboardPage } from '@ui/pages/insights/dashboard.page';
import { ForecastPage } from '@ui/pages/insights/forecast.page';
import { JoinNoticePage } from '@ui/pages/insights/join-notice.page';
import { ReportsPage } from '@ui/pages/insights/reports.page';

/** How long a new location can stay off the flag list (`FeatureFlagServiceImpl` cache). */
const FLAG_CACHE_WAIT_MS = 30_000;
/** Longer than a test takes, so "today" does not change under it. */
const MIDNIGHT_MARGIN_MS = 120_000;
/** A new location, the switch moved and confirmed, and in teardown a restore that may wait out an API restart. */
const BILLING_OFF_FIXTURE_MS = 180_000;

export type InsightsUiFixtures = {
  dashboardPage: InsightsDashboardPage;
  reportsPage: ReportsPage;
  attendancePatternsPage: AttendancePatternsPage;
  forecastPage: ForecastPage;
  joinNoticePage: JoinNoticePage;
  /** A new location with no records. The test adds them. All removed after. Not mocked. */
  gym: InsightsGym;
  /** A second location, as `gym`. */
  otherGym: InsightsGym;
  /** A new location with Billing off there only, and Billing put back afterwards. `@billing-off` only. Not mocked. */
  billingOffLocation: BillingOffLocation;
  /** The records made at `billingOffLocation`. Removed after Billing is back on. Not mocked. */
  billingOffGym: InsightsGym;
};

export const test = core.extend<InsightsUiFixtures>({
  dashboardPage: pageFixture(InsightsDashboardPage),
  reportsPage: pageFixture(ReportsPage),
  attendancePatternsPage: pageFixture(AttendancePatternsPage),
  forecastPage: pageFixture(ForecastPage),
  joinNoticePage: pageFixture(JoinNoticePage),
  gym: async ({ playwright }, use) => {
    // The wait for the flag list, and for the new day when it is near midnight, is part of this test.
    const nearMidnight = isNearLocationMidnight(MIDNIGHT_MARGIN_MS);
    test.setTimeout(TIMEOUTS.max + FLAG_CACHE_WAIT_MS * 2 + (nearMidnight ? MIDNIGHT_MARGIN_MS : 0));
    await expect
      .poll(() => isNearLocationMidnight(MIDNIGHT_MARGIN_MS), {
        message: 'the date at the location did not change',
        intervals: [1_000],
        timeout: MIDNIGHT_MARGIN_MS + TIMEOUTS.action,
      })
      .toBe(false);
    await withInsightsGym(playwright, use);
  },
  otherGym: async ({ playwright }, use) => withInsightsGym(playwright, use),
  billingOffLocation: [
    async ({ playwright }, use, testInfo) => {
      // Only that project runs alone, with one worker. Anywhere else the switch would move under other tests.
      if (testInfo.project.name !== BILLING_OFF_UI_PROJECT) {
        throw new Error(
          `billingOffLocation runs only in the ${BILLING_OFF_UI_PROJECT} project (npm run test:billing-off), ` +
            `not ${testInfo.project.name}. Tag the test @billing-off.`,
        );
      }
      const created = await createBillingOffLocation(playwright);
      try {
        await use(created.billingOffLocation);
      } finally {
        await created.remove();
      }
    },
    { timeout: BILLING_OFF_FIXTURE_MS },
  ],
  billingOffGym: async ({ billingOffLocation }, use) => {
    // Switching Billing back on waits for the flag list, up to 41s, inside the test.
    test.setTimeout(TIMEOUTS.max + FLAG_CACHE_WAIT_MS * 2);
    const gym = new InsightsGym(billingOffLocation.api, billingOffLocation.locationId, billingOffLocation.name);
    billingOffLocation.afterRestore(() => gym.remove());
    await use(gym);
  },
});

export { expect };
