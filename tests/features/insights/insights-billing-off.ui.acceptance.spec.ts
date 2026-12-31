// spec: specs/features/insights.md
// seed: tests/agents/seed.spec.ts
import { featureSwitchedOnGiven } from '@api/support';
import { squash } from '@squash/annotations';
import { DASHBOARD_FIGURES } from '@ui/pages/insights/insights.constants';
import { test } from './fixtures';
import { thisMonth } from './period';

// Moves the organisation's one Billing switch off a location it creates, so these run only in the `@billing-off` project
// (`npm run test:billing-off`), with nothing else running. That is also why the owner's revenue can be compared exactly.
test.describe('Insights Billing-off UI acceptance', { tag: ['@insights', '@ui', '@desktop', '@squash'] }, () => {
  const expectBillingOn = featureSwitchedOnGiven('Billing');
  const expectReportingOn = featureSwitchedOnGiven('Reporting');

  test.beforeEach(() => {
    expectBillingOn();
  });

  test(
    'owner should see revenue this month once Billing is on',
    {
      tag: ['@acceptance', '@local-sign-in', '@gym-extras-on', '@billing-off'],
      annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
    },
    async ({ billingOffLocation, billingOffGym, dashboardPage }) => {
      await dashboardPage.signIn();
      await dashboardPage.open();
      const before = await dashboardPage.readEuroRevenue();

      const paid = await test.step('Given Billing is off and the owner records a cash payment for a new member', () =>
        billingOffGym.recordCashPayments());

      await test.step('And the owner switches Billing on', async () => {
        await billingOffLocation.switchBillingOn();
      });

      await test.step('When the owner opens the dashboard', async () => {
        await dashboardPage.open();
      });

      await test.step(`Then "Revenue this month" has grown by the payment's amount, with last month beside it`, async () => {
        await dashboardPage.expectEuroRevenue(before + paid.total);
      });

      await test.step('And "Failed payments this month" is shown', async () => {
        await dashboardPage.expectFigureShown(DASHBOARD_FIGURES.failedPayments);
      });
    },
  );

  test(
    'owner should see the revenue report for a chosen period',
    {
      tag: ['@acceptance', '@local-sign-in', '@gym-extras-on', '@billing-off'],
      annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
    },
    async ({ billingOffLocation, billingOffGym, reportsPage }) => {
      await test.step('Given Reporting is on', () => {
        expectReportingOn();
      });

      const paid = await test.step('And payments exist for one plan at one location this month', async () => {
        const payments = await billingOffGym.recordCashPayments(2);
        await billingOffLocation.switchBillingOn();
        return payments;
      });

      await test.step('When the owner opens the revenue report for this month', async () => {
        await reportsPage.signIn();
        await reportsPage.openRevenue({ ...thisMonth(), locationId: billingOffGym.locationId });
      });

      await test.step('Then the revenue shown equals those payments', async () => {
        await reportsPage.expectTotal(paid);
      });

      await test.step('And it is broken down by that plan and location', async () => {
        await reportsPage.splitBy('Plan');
        await reportsPage.expectOnlyPart(paid.planName, paid);
        await reportsPage.splitBy('Location');
        await reportsPage.expectOnlyPart(billingOffGym.name, paid);
      });
    },
  );
});
