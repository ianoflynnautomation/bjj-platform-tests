// spec: specs/features/accounts.md
// seed: tests/agents/seed.spec.ts
import { test, accountsTestConfig } from './fixtures';
import { SEEDED_ORDER_DISPATCHED, SEEDED_ORDER_GUEST, SEEDED_ORDER_SHOPPER } from './seeded';
import { featureSwitchedOnGiven } from '@api/support';
import { squash } from '@squash/annotations';

test.use(accountsTestConfig);

// The shopper is read-only here: the guest order is seeded and never changed. Merch only, no competitions tag.
test.describe('Accounts Orders guest UI acceptance', { tag: ['@accounts', '@ui', '@desktop', '@squash'] }, () => {
  const givenMerchSwitchedOn = featureSwitchedOnGiven('Merch');

  test(
    'account holder should see the guest order placed with their email before they had an account',
    {
      tag: ['@acceptance', '@merch-on', '@local-sign-in'],
      annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
    },
    async ({ shopperSession, accountSignInPage, accountOrdersPage, accountOrderPage }) => {
      const [line] = SEEDED_ORDER_GUEST.lines;

      await test.step('Given an account holder signed in as `shopper@acceptance.bjj-platform.test`', async () => {
        givenMerchSwitchedOn();
        await accountSignInPage.startSignedIn(shopperSession);
      });

      await test.step('When the account holder opens Orders in their account', async () => {
        await accountOrdersPage.goTo();
      });

      await test.step('Then order `BJE-20260110-GUEST1` is listed', async () => {
        await accountOrdersPage.expectOrderListed(SEEDED_ORDER_GUEST.number);
      });

      await test.step('And it shows "Harp Rashguard, Size M × 2", €96.50 and "Confirmed"', async () => {
        await accountOrdersPage.expectOrderSummary({
          number: SEEDED_ORDER_GUEST.number,
          itemsText: `${line.productName}, Size ${line.sizeId} × ${line.quantity}`,
          total: SEEDED_ORDER_GUEST.totalText,
          status: 'Confirmed',
        });
      });

      await test.step('And opening it shows the order with its delivery address', async () => {
        await accountOrdersPage.openOrder(SEEDED_ORDER_GUEST.number);
        await accountOrderPage.expectNumber(SEEDED_ORDER_GUEST.number);
        await accountOrderPage.expectLines([`${line.productName}, Size ${line.sizeId} × ${line.quantity}`]);
        await accountOrderPage.expectAddress(SEEDED_ORDER_GUEST.addressLines);
      });
    },
  );

  test(
    "account holder should not see another shopper's orders",
    {
      tag: ['@acceptance', '@merch-on', '@local-sign-in'],
      annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
    },
    async ({ buyerSession, accountSignInPage, accountOrdersPage, accountOrderPage }) => {
      await test.step('Given an account holder signed in as `buyer@acceptance.bjj-platform.test`', async () => {
        givenMerchSwitchedOn();
        await accountSignInPage.startSignedIn(buyerSession);
      });

      await test.step('When the account holder opens Orders in their account', async () => {
        await accountOrdersPage.goTo();
        // Readiness only: the buyer's own order is listed, so the absence below is not the loading state.
        await accountOrdersPage.waitUntilListed(SEEDED_ORDER_DISPATCHED.number);
      });

      await test.step("Then neither of the shopper's orders is listed", async () => {
        await accountOrdersPage.expectOrdersNotListed([SEEDED_ORDER_SHOPPER.number, SEEDED_ORDER_GUEST.number]);
      });

      await test.step("And opening `/account/orders/acce77000000000000000001` (the shopper's order) shows that the order could not be found", async () => {
        await accountOrderPage.goToNotInAccount(SEEDED_ORDER_SHOPPER.id);
        await accountOrderPage.expectNotInThisAccount();
        await accountOrderPage.expectNoOrderDetailsBesideMessage();
      });
    },
  );
});
