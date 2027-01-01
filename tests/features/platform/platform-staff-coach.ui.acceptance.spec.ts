// spec: specs/features/platform.md
// seed: tests/agents/seed.spec.ts
import { featureSwitchedOnGiven } from '@api/support';
import { ADMIN_ROLES } from '@ui/pages/platform/admin-roles.page';
import { test, platformTestConfig } from './fixtures';

// What the coach's role is refused. The coach signs in through the staff refresh cookie the `coach` fixture puts in the browser.
test.use(platformTestConfig);

test.describe('Platform coach UI acceptance', { tag: ['@platform', '@ui', '@desktop'] }, () => {
  test(
    'coach should be refused the features page',
    { tag: ['@acceptance', '@local-sign-in'] },
    async ({ coach: _signedIn, adminRolesPage }) => {
      await test.step('Given a coach is signed in', () => {
        // The `coach` fixture signed in and checked the login.
      });

      await test.step('When they open the features page', async () => {
        await adminRolesPage.openAdminArea();
        await adminRolesPage.openAddress(ADMIN_ROLES.featuresRoute);
      });

      await test.step('Then the page is refused', async () => {
        await adminRolesPage.expectNotAllowed(ADMIN_ROLES.featuresRoute);
      });

      await test.step('And the features menu entry is absent', async () => {
        await adminRolesPage.expectTabsOffer(ADMIN_ROLES.overviewTab, [ADMIN_ROLES.featuresTab]);
      });
    },
  );

  test.describe('with competitions and merch on', () => {
    const givenSwitchedOn = featureSwitchedOnGiven('Competitions', 'Merch');

    test(
      'coach should not be offered the sales figures or the payment settings',
      { tag: ['@acceptance', '@competitions-on', '@merch-on', '@local-sign-in'] },
      async ({ coach: _signedIn, adminRolesPage }) => {
        await test.step('Given competitions and merch are switched on', () => {
          givenSwitchedOn();
        });

        await test.step('And `coach@bjjeire.test` is signed in', () => {
          // The `coach` fixture signed in and checked the login.
        });

        await test.step("When they open the admin area, then the sales figures' address, then the payments address", async () => {
          await adminRolesPage.openAdminArea();
          await adminRolesPage.openAddress(ADMIN_ROLES.salesRoute);
          await adminRolesPage.openAddress(ADMIN_ROLES.paymentsRoute);
        });

        await test.step('Then the admin area offers neither a Sales nor a Payments tab', async () => {
          await adminRolesPage.expectTabsOffer(ADMIN_ROLES.competitionsTab, [
            ADMIN_ROLES.salesTab,
            ADMIN_ROLES.paymentsTab,
          ]);
        });

        await test.step('And each address says the page is not theirs', async () => {
          await adminRolesPage.expectNotAllowed(ADMIN_ROLES.salesRoute);
          await adminRolesPage.expectNotAllowed(ADMIN_ROLES.paymentsRoute);
        });
      },
    );
  });
});
