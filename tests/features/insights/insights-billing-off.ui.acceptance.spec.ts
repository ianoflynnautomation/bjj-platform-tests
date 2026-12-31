// spec: specs/features/insights.md
// seed: tests/agents/seed.spec.ts
import { featureSwitchedOnGiven } from '@api/support';
import { squash } from '@squash/annotations';
import { DASHBOARD_FIGURES } from '@ui/pages/insights/insights.constants';
import { test } from './fixtures';

// Moves the organisation's one Billing switch off a location it creates, so this runs only in the `@billing-off` project
// (`npm run test:billing-off`), with nothing else running. That is also why the owner's revenue can be compared exactly.
test.describe('Insights Billing-off UI acceptance', { tag: ['@insights', '@ui', '@desktop', '@squash'] }, () => {
  const expectBillingOn = featureSwitchedOnGiven('Billing');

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
        billingOffGym.recordCashPayment());

      await test.step('And the owner switches Billing on', async () => {
        await billingOffLocation.switchBillingOn();
      });

      await test.step('When the owner opens the dashboard', async () => {
        await dashboardPage.open();
      });

      await test.step(`Then "Revenue this month" has grown by the payment's amount, with last month beside it`, async () => {
        await dashboardPage.expectEuroRevenue(before + paid);
      });

      await test.step('And "Failed payments this month" is shown', async () => {
        await dashboardPage.expectFigureShown(DASHBOARD_FIGURES.failedPayments);
      });
    },
  );
});
