// spec: specs/features/insights.md
// seed: tests/agents/seed.spec.ts
import { featureSwitchedOnGiven } from '@api/support';
import { squash } from '@squash/annotations';
import { test } from './fixtures';
import { monthsToYearEnd, thisMonth, today, weekdayToday } from './period';

/** One member in ten places, under the page's 25% level for a quiet class. */
const QUIET_CAPACITY = 10;
const QUIET_FILL = 10;
const FULL_FILL = 100;

const annotation = squash({
  weight: 'medium',
  status: 'work in progress',
  nature: 'functional',
  type: 'regression',
});

// Each test reads a location of its own, so what it reads is only what it made. The revenue report by plan needs a
// payment taken by hand, so it is in `insights-billing-off.ui.acceptance.spec.ts`.
test.describe('Insights UI acceptance', { tag: ['@insights', '@ui', '@desktop', '@squash'] }, () => {
  const expectSwitchedOn = featureSwitchedOnGiven(
    'Billing',
    'PointOfSale',
    'Reporting',
    'AttendanceAnalytics',
    'RevenueForecasting',
    'MemberInsights',
  );

  test.beforeEach(() => {
    expectSwitchedOn();
  });

  test(
    'owner should receive a spreadsheet of a report',
    { tag: ['@acceptance', '@local-sign-in', '@gym-extras-on'], annotation },
    async ({ gym, reportsPage }) => {
      await test.step('Given the owner is looking at a revenue report for their locations', async () => {
        const taken = await gym.takeRevenue();
        await reportsPage.signIn();
        await reportsPage.openRevenue({ ...thisMonth(), locationId: gym.locationId });
        await reportsPage.expectOnlyPart(gym.name, { total: taken, count: 1 });
      });

      const spreadsheet = await test.step('When they export it', () => reportsPage.exportReport());

      await test.step('Then they receive a spreadsheet', () => {
        reportsPage.expectSpreadsheet(spreadsheet);
      });

      await test.step('And its rows match the report they were shown', async () => {
        await reportsPage.expectRowsMatch(spreadsheet);
      });
    },
  );

  test(
    'coach should not be able to open reports',
    { tag: ['@acceptance', '@local-sign-in', '@gym-extras-on'], annotation },
    async ({ gym, reportsPage }) => {
      await test.step('Given Reporting is on', async () => {
        expectSwitchedOn();
        await gym.takeRevenue();
      });

      await test.step('And a coach is signed in', async () => {
        await reportsPage.signIn(await gym.addStaff('COACH'));
      });

      await test.step('When they open `/admin/reports`', async () => {
        await reportsPage.openRefused();
      });

      await test.step('Then the page says "Not allowed"', async () => {
        await reportsPage.expectNotAllowed();
      });

      await test.step('And there is no Reports tab', async () => {
        await reportsPage.expectNoReportsTab();
      });

      await test.step('And no revenue figure is shown', async () => {
        await reportsPage.expectNoRevenue();
      });
    },
  );

  test(
    'owner should see which hours are busiest',
    { tag: ['@acceptance', '@local-sign-in', '@gym-extras-on'], annotation },
    async ({ attendancePatternsPage, gym }) => {
      const period = { ...today(), locationId: gym.locationId };
      const busy = { weekday: weekdayToday(), hour: '00:00', count: 3 };
      const quiet = { weekday: weekdayToday(), hour: '01:00', count: 2 };

      await test.step('Given Attendance analytics is on', () => {
        expectSwitchedOn();
      });

      await test.step('And one hour has more check-ins than the others', async () => {
        await gym.fillClass(await gym.addClassToday({ startsAt: busy.hour }), busy.count);
        await gym.fillClass(await gym.addClassToday({ startsAt: quiet.hour }), quiet.count);
      });

      await test.step('When the owner opens attendance analytics', async () => {
        await attendancePatternsPage.signInAsOwner();
        await attendancePatternsPage.open(period);
      });

      await test.step('Then that hour is shown as the busiest', async () => {
        await attendancePatternsPage.expectBusiest(busy, period);
      });

      await test.step('And the counts are by weekday for the location', async () => {
        await attendancePatternsPage.expectHours(gym.name, [busy, quiet]);
      });
    },
  );

  test(
    'owner should see which classes fill',
    { tag: ['@acceptance', '@local-sign-in', '@gym-extras-on'], annotation },
    async ({ attendancePatternsPage, gym }) => {
      const { full, quiet } = await test.step('Given classes with a capacity, some full and some quiet', async () => {
        const classes = {
          full: await gym.addClassToday({ startsAt: '00:00', capacity: 2 }),
          quiet: await gym.addClassToday({ startsAt: '01:00', capacity: QUIET_CAPACITY }),
        };
        await gym.fillClass(classes.full, 2);
        await gym.fillClass(classes.quiet, 1);
        return classes;
      });

      await test.step('When the owner views class trends', async () => {
        await attendancePatternsPage.signInAsOwner();
        await attendancePatternsPage.open({ ...today(), locationId: gym.locationId });
      });

      await test.step('Then each class shows its average fill', async () => {
        await attendancePatternsPage.expectAverageFill(full.name, FULL_FILL);
        await attendancePatternsPage.expectAverageFill(quiet.name, QUIET_FILL);
      });

      await test.step('And the full classes are distinguished from the quiet ones', async () => {
        await attendancePatternsPage.expectFillStatus(full.name, 'Fills');
        await attendancePatternsPage.expectFillStatus(quiet.name, 'Runs under');
      });
    },
  );

  test(
    'owner should see expected revenue to the financial year end',
    { tag: ['@acceptance', '@local-sign-in', '@gym-extras-on'], annotation },
    async ({ forecastPage, gym }) => {
      await test.step('Given Revenue forecasting and Billing are on', async () => {
        expectSwitchedOn();
        await gym.addRenewingMember();
      });

      await test.step('And the financial year ends on 31 December', async () => {
        await gym.confirmFinancialYearEnd({ month: 12, day: 31 });
      });

      await test.step('When the owner opens the forecast', async () => {
        await forecastPage.signInAsOwner();
        await forecastPage.open(gym);
      });

      await test.step('Then each month to 31 December is shown', async () => {
        await forecastPage.expectMonths(gym, monthsToYearEnd());
      });

      await test.step('And each month shows a low and a high around its expected figure', async () => {
        await forecastPage.expectRangeAroundEachMonth(gym);
      });

      await test.step('And the page says the forecast is based on the memberships renewing', async () => {
        await forecastPage.expectBasedOnRenewals();
      });
    },
  );

  test(
    'owner should be told the forecast is uncertain when history is short',
    { tag: ['@acceptance', '@local-sign-in', '@gym-extras-on'], annotation },
    async ({ forecastPage, gym }) => {
      const renewals = await test.step('Given less than three months of billing history', () =>
        gym.addRenewingMember());

      await test.step('When the owner opens the forecast', async () => {
        await forecastPage.signInAsOwner();
        await forecastPage.open(gym);
      });

      await test.step('Then they are told the forecast is uncertain', async () => {
        await forecastPage.expectUncertain();
      });

      await test.step('And the reason is the short history', async () => {
        await forecastPage.expectShortHistoryReason();
      });

      await test.step('And the forecast is built from scheduled renewals only', async () => {
        await forecastPage.expectMonths(gym, monthsToYearEnd());
        await forecastPage.expectRenewalsOnly(gym, renewals);
      });
    },
  );

  test(
    'member should be told about health labels when they join',
    { tag: ['@acceptance', '@gym-extras-on'], annotation },
    async ({ joinNoticePage }) => {
      await test.step('Given Member insights is on', () => {
        expectSwitchedOn();
      });

      await test.step('When an adult joins', async () => {
        await joinNoticePage.open();
      });

      await test.step('Then the privacy notice says staff see a health label from their attendance, bookings and payments', async () => {
        await joinNoticePage.expectHealthLabelNotice();
      });
    },
  );
});
