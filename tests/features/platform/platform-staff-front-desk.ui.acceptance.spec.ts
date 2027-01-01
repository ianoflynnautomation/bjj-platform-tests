// spec: specs/features/platform.md
// seed: tests/agents/seed.spec.ts
import { featureSwitchedOnGiven, expectProblem, ProblemType } from '@api/support';
import { readCompetition, requestCompetitionRename } from '@api/features/platform/platform-competitions.service';
import { ADMIN_ROLES } from '@ui/pages/platform/admin-roles.page';
import { expect, test, platformTestConfig } from './fixtures';
import { SEEDED_PAID_ORDER } from './seeded';

// Spec 007 slice 5: a role is refused what FR-001a does not allow. The front desk signs in through the staff refresh
// cookie the `frontDesk` fixture puts in the browser; the competition the edit aims at is the owner's draft, cancelled afterwards.
test.use(platformTestConfig);

test.describe('Platform front desk UI acceptance', { tag: ['@platform', '@ui', '@desktop'] }, () => {
  const givenSwitchedOn = featureSwitchedOnGiven('Competitions', 'Merch');
  const givenMerchOn = featureSwitchedOnGiven('Merch');

  test(
    "front desk should see an order's delivery details without the shopper's email or phone",
    { tag: ['@acceptance', '@merch-on', '@local-sign-in'] },
    async ({ frontDesk: _signedIn, adminRolesPage }) => {
      const { number, status, delivery, item, contact } = SEEDED_PAID_ORDER;

      await test.step('Given merch is switched on', () => {
        givenMerchOn();
      });

      await test.step("When `front-desk@bjjeire.test` finds the seeded paid order among the shop's orders", async () => {
        await adminRolesPage.findShopOrder(status, number);
      });

      const downloaded = await test.step('And downloads the order list', () => adminRolesPage.downloadOrderList());

      await test.step('Then the order shows the delivery name, address and item', async () => {
        await adminRolesPage.expectOrderDelivery(number, delivery, item);
      });

      await test.step("And the order shows neither the shopper's email nor the shopper's phone", async () => {
        await adminRolesPage.expectOrderHidesContact(number, contact);
      });

      await test.step('And the downloaded list holds that order with neither of them', () => {
        adminRolesPage.expectExportedOrderHidesContact(downloaded, number, contact);
      });
    },
  );

  test(
    'front desk should see orders only, and be told the competitions area is not theirs',
    { tag: ['@acceptance', '@competitions-on', '@merch-on', '@local-sign-in'] },
    async ({ frontDesk, draftCompetition, owner, organiserApi, adminRolesPage }) => {
      await test.step('Given competitions and merch are switched on', () => {
        givenSwitchedOn();
      });

      await test.step('When `front-desk@bjjeire.test` signs in and opens the admin area', async () => {
        await adminRolesPage.openAdminArea();
        await adminRolesPage.openShopOrders(SEEDED_PAID_ORDER.statusFilter, SEEDED_PAID_ORDER.number);
      });

      await test.step('And opens the admin competitions address directly', async () => {
        await adminRolesPage.openAddress(ADMIN_ROLES.competitionsRoute);
      });

      const refusal = await test.step('And a client with the same token tries to edit a competition', () =>
        requestCompetitionRename(
          organiserApi,
          frontDesk.authHeaders,
          draftCompetition,
          `${draftCompetition.name} edited`,
        ));

      await test.step("Then the tabs offer the shop's orders and no Competitions or Staff tab", async () => {
        await adminRolesPage.expectTabsOffer(ADMIN_ROLES.shopTab, [ADMIN_ROLES.competitionsTab, ADMIN_ROLES.staffTab]);
      });

      await test.step('And a paid order offers dispatch and no "Cancel and refund"', async () => {
        await adminRolesPage.expectOrderOffersDispatchOnly(SEEDED_PAID_ORDER.number);
      });

      await test.step('And the competitions address says the area is not theirs', async () => {
        await adminRolesPage.expectNotAllowed(ADMIN_ROLES.competitionsRoute);
      });

      await test.step('And the edit is refused 403 with `reason` `role`, and the competition is unchanged', async () => {
        await expectProblem(refusal, 403, ProblemType.Forbidden);
        expect(await refusal.json()).toMatchObject({ reason: 'role' });
        const after = await readCompetition(organiserApi, owner.authHeaders, draftCompetition.id);
        expect(after).toMatchObject({ name: draftCompetition.name, version: draftCompetition.version });
      });
    },
  );
});
