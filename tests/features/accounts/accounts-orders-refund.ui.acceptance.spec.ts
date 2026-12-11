// spec: specs/features/accounts.md
// seed: tests/agents/seed.spec.ts
import { test, accountsTestConfig } from './fixtures';
import { SEEDED_ORDER_REFUNDED, SEEDED_ORDER_REFUND_FAILED } from './seeded';
import { featureSwitchedOnGiven } from '@api/support';
import { squash } from '@squash/annotations';

test.use(accountsTestConfig);

// The buyer is read-only here: the order is seeded and never changed. Merch only, no competitions tag.
test.describe('Accounts Orders refund UI acceptance', { tag: ['@accounts', '@ui', '@desktop', '@squash'] }, () => {
  const givenMerchSwitchedOn = featureSwitchedOnGiven('Merch');

  test(
    'account holder should see a refunded order as refunded in full',
    {
      tag: ['@acceptance', '@merch-on', '@local-sign-in'],
      annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
    },
    async ({ buyerSession, accountSignInPage, accountOrdersPage, accountOrderPage }) => {
      await test.step('Given an account holder signed in as `buyer@acceptance.bjj-platform.test`', async () => {
        givenMerchSwitchedOn();
        await accountSignInPage.startSignedIn(buyerSession);
      });

      await test.step('When the account holder opens order `BJE-20261201-RFNDED`', async () => {
        await accountOrdersPage.goTo();
        await accountOrdersPage.openOrder(SEEDED_ORDER_REFUNDED.number);
      });

      await test.step('Then it shows "Refunded" and "This order was refunded in full to your original payment method."', async () => {
        await accountOrderPage.expectStatus('Refunded');
        await accountOrderPage.expectMessage('This order was refunded in full to your original payment method.');
      });

      await test.step('And it offers no way to pay', async () => {
        await accountOrderPage.expectNoReturnToPayment();
      });
    },
  );

  test(
    'account holder should see a guest order whose refund is still with Stripe as refund issued',
    {
      tag: ['@acceptance', '@merch-on', '@local-sign-in'],
      annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
    },
    async ({ buyerSession, accountSignInPage, accountOrdersPage, accountOrderPage }) => {
      await test.step('Given an account holder signed in as `buyer@acceptance.bjj-platform.test`', async () => {
        givenMerchSwitchedOn();
        await accountSignInPage.startSignedIn(buyerSession);
      });

      await test.step('When the account holder opens Orders in their account', async () => {
        await accountOrdersPage.goTo();
      });

      await test.step('Then `BJE-20261201-RFFAIL` is listed, though it was placed as a guest', async () => {
        await accountOrdersPage.expectOrderListed(SEEDED_ORDER_REFUND_FAILED.number);
      });

      await test.step('And opening it shows "Refunded", "A full refund has been issued. It can take 5 to 10 days to appear." and the Belfast delivery address', async () => {
        await accountOrdersPage.openOrder(SEEDED_ORDER_REFUND_FAILED.number);
        await accountOrderPage.expectStatus('Refunded');
        await accountOrderPage.expectMessage('A full refund has been issued. It can take 5 to 10 days to appear.');
        await accountOrderPage.expectAddress(SEEDED_ORDER_REFUND_FAILED.addressLines);
      });
    },
  );
});
