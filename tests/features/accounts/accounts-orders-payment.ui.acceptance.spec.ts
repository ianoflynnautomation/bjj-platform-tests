// spec: specs/features/accounts.md
// seed: tests/agents/seed.spec.ts
import { test, expect, accountsTestConfig } from './fixtures';
import { featureSwitchedOnGiven } from '@api/support';
import { squash } from '@squash/annotations';

test.use(accountsTestConfig);

// An order awaiting payment, merch only: no competitions tag. `@stripe-paid` runs in `chromium-desktop-stripe`, one worker.
test.describe('Accounts Orders payment UI acceptance', { tag: ['@accounts', '@ui', '@desktop', '@squash'] }, () => {
  const givenMerchSwitchedOn = featureSwitchedOnGiven('Merch');

  test(
    'account holder should be offered Return to payment for an order awaiting payment and leave for the same payment page',
    {
      tag: ['@acceptance', '@merch-on', '@local-sign-in', '@stripe-paid'],
      annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
    },
    async ({ namedAccount, unpaidOrder, stripePayment, accountSignInPage, accountOrdersPage }) => {
      await test.step('Given the organiser has published a product with stock (setup)', () => {
        // The `unpaidOrder` fixture publishes the product and hides it again afterwards.
        givenMerchSwitchedOn();
      });

      await test.step("And a signed-in account holder who has started paying for it and left Stripe's page without paying", async () => {
        // The fixture started the order with the account's token and never opened Stripe's page.
        await accountSignInPage.startSignedIn(namedAccount.session);
      });

      await test.step('When the account holder opens Orders in their account', async () => {
        await accountOrdersPage.goTo();
        await accountOrdersPage.waitUntilListed(unpaidOrder.orderNumber);
      });

      const leftFor = await test.step('And the account holder chooses Return to payment on that order', async () => {
        // The click and the listener run together: the navigation to Stripe is stopped and its address read.
        return stripePayment.addressAfter(() => accountOrdersPage.chooseReturnToPayment(unpaidOrder.orderNumber));
      });

      await test.step('Then the order is listed with its number and "Waiting for payment"', async () => {
        await accountOrdersPage.expectOrderStatus(unpaidOrder.orderNumber, 'Waiting for payment');
      });

      await test.step('And the account holder leaves for the payment address the order was started with', () => {
        expect(leftFor).toBe(unpaidOrder.checkoutRequestUrl);
      });
    },
  );

  test(
    'account holder should see an order that was not paid in time as not paid',
    {
      tag: ['@acceptance', '@merch-on', '@local-sign-in', '@stripe-paid'],
      annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
    },
    async ({ namedAccount, unpaidOrder, endHold, accountSignInPage, accountOrdersPage, accountOrderPage }) => {
      await test.step('Given the organiser has published a product with stock (setup)', () => {
        givenMerchSwitchedOn();
      });

      await test.step('And a signed-in account holder who has started paying for it', async () => {
        await accountSignInPage.startSignedIn(namedAccount.session);
      });

      await test.step('And Stripe has ended the payment session without a payment', async () => {
        await endHold();
      });

      await test.step('When the account holder opens that order from Orders in their account', async () => {
        await accountOrdersPage.goTo();
        await accountOrdersPage.openOrder(unpaidOrder.orderNumber);
      });

      await test.step('Then the order shows "Not paid"', async () => {
        await accountOrderPage.expectStatus('Not paid');
      });

      await test.step('And it says the order was not paid in time, its items went back on sale and nothing was charged', async () => {
        await accountOrderPage.expectMessage(
          'This order was not paid in time, so its items went back on sale. Nothing was charged.',
        );
      });

      await test.step('And it offers no way to pay', async () => {
        await accountOrderPage.expectNoReturnToPayment();
      });
    },
  );

  test(
    'account holder should place an order signed in and see it in Orders, owned by their account',
    {
      tag: ['@acceptance', '@merch-on', '@local-sign-in', '@stripe-paid'],
      annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
    },
    async ({
      namedAccount,
      ownProduct,
      orderPayment,
      otherAccountOrderNumbers,
      accountSignInPage,
      accountCheckoutPage,
      accountCheckoutCompletePage,
      accountOrdersPage,
      accountOrderPage,
    }) => {
      let orderNumber = '';

      await test.step('Given the organiser has published a product with stock (setup)', () => {
        // The `ownProduct` fixture publishes the product and hides it again afterwards.
        givenMerchSwitchedOn();
      });

      await test.step('And a signed-in account holder with it in their basket', async () => {
        await accountSignInPage.startSignedIn(namedAccount.session);
        await accountCheckoutPage.addToBasket(ownProduct.slug, ownProduct.size);
      });

      await test.step('When the account holder checks out and Stripe confirms the payment', async () => {
        await accountCheckoutPage.goTo();
        await orderPayment.startPayment(() => accountCheckoutPage.payForDelivery());
        await orderPayment.confirmPayment();
        // Back from Stripe: the thank-you page gives the order's number, read for the steps below.
        orderNumber = await accountCheckoutCompletePage.returnFromStripe(orderPayment.sessionId());
      });

      await test.step('And the account holder opens Orders', async () => {
        await accountOrdersPage.goTo();
        await accountOrdersPage.waitUntilListed(orderNumber);
      });

      await test.step('Then the order is listed with the number the thank-you page gave, the product and "Confirmed"', async () => {
        await accountOrdersPage.expectOrderForProduct(orderNumber, ownProduct.name, 'Confirmed');
      });

      await test.step("And opening it shows the account's email as the buyer", async () => {
        await accountOrdersPage.openOrder(orderNumber);
        await accountOrderPage.expectBuyer(namedAccount.email);
      });

      await test.step('And a second fresh account does not find that order', async () => {
        expect(await otherAccountOrderNumbers()).not.toContain(orderNumber);
      });
    },
  );
});
