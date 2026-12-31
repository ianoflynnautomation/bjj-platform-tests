// spec: specs/features/shop.md
// seed: tests/agents/seed.spec.ts
import { expect, test, merchTestConfig } from './fixtures';
import { merchSwitchedOnGiven } from './merch-switched-on-ui';
import { newAccountIdentity, checkoutSessionIdOf } from '@api/support';
import { eurosFromCents } from './shop-delivery';
import { squash } from '@squash/annotations';

const NEW_PRICE_CENTS = 3200;
const NEW_PRICE_TEXT = eurosFromCents(NEW_PRICE_CENTS);

test.use(merchTestConfig);

test.describe(
  'Stores UI acceptance: merch checkout and payment',
  { tag: ['@stores', '@ui', '@desktop', '@merch-on', '@squash'] },
  () => {
    // The API allows three unpaid orders per client address, and every worker shares one address. `@stripe-paid` tests run
    // only in the one-worker `chromium-desktop-stripe` project (src/ui/config/playwright.ts).
    const givenSwitchedOn = merchSwitchedOnGiven();

    test(
      'visitor should return to the same payment page from the basket while the order is held',
      {
        tag: ['@acceptance', '@local-sign-in', '@stripe-paid'],
        annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ publishedProduct, productPage, basketPage, checkoutPage, shopPayment }) => {
        let firstAddress = '';
        let secondAddress = '';

        await test.step('Given the organiser has published a product with stock in size M (setup)', () => {
          givenSwitchedOn();
        });

        await test.step("And a visitor has started paying for one of size M and left Stripe's page without paying", async () => {
          const buyer = newAccountIdentity();
          await productPage.goToPublishedProduct(publishedProduct.slug);
          await productPage.chooseSize('M');
          await productPage.addToBasket();
          await basketPage.openFromNavigation();
          await basketPage.goToCheckout();
          await checkoutPage.fillGuestDetails({
            name: buyer.displayName,
            email: buyer.email,
            line1: '1 Test Street',
            town: 'Galway',
            county: 'Galway',
          });
          const leaving = shopPayment.nextStripeAddress();
          await checkoutPage.pay();
          firstAddress = await leaving;
        });

        await test.step('When the visitor opens the basket in the same tab', async () => {
          await basketPage.goTo();
        });

        await test.step('And chooses Return to payment', async () => {
          const leaving = shopPayment.nextStripeAddress();
          await basketPage.returnToPayment();
          secondAddress = await leaving;
        });

        await test.step('Then the basket says the order is waiting for payment and names its number', async () => {
          await basketPage.expectOrderWaitingForPayment(shopPayment.lastStartedOrder().orderNumber);
        });

        await test.step('And it says its items are held until a time', async () => {
          await basketPage.expectHeldUntilATime();
        });

        await test.step("And the visitor is taken to Stripe's payment page for the same session as before", () => {
          expect(checkoutSessionIdOf(secondAddress)).toBe(checkoutSessionIdOf(firstAddress));
        });

        await test.step("And the product's size M shows one fewer available while the order is held", async () => {
          expect(await publishedProduct.availableIn('M')).toBe((publishedProduct.stock['M'] ?? 0) - 1);
        });
      },
    );

    test(
      'visitor should leave for the payment page without being asked to sign in',
      {
        tag: ['@acceptance', '@local-sign-in', '@stripe-paid'],
        annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ publishedProduct, productPage, basketPage, checkoutPage, shopPayment }) => {
        let paymentAddress = '';

        await test.step('Given the organiser has published a product with stock (setup)', () => {
          givenSwitchedOn();
        });

        await test.step('And a visitor who is not signed in has one in their basket', async () => {
          await productPage.addSizeToBasket(publishedProduct.slug, 'M');
        });

        await test.step('When the visitor gives a name, an email and an Irish address, accepts the terms and asks to pay', async () => {
          const buyer = newAccountIdentity();
          await basketPage.openFromNavigation();
          await basketPage.goToCheckout();
          await checkoutPage.fillGuestDetails({
            name: buyer.displayName,
            email: buyer.email,
            line1: '1 Test Street',
            town: 'Galway',
            county: 'Galway',
          });
          const leaving = shopPayment.nextStripeAddress();
          await checkoutPage.pay();
          paymentAddress = await leaving;
        });

        await test.step("Then the visitor is taken to Stripe's payment page", () => {
          expect(checkoutSessionIdOf(paymentAddress)).toBe(shopPayment.lastStartedOrder().sessionId);
        });

        await test.step('And at no point was the visitor asked to sign in or create an account', async () => {
          await checkoutPage.expectNoAccountNeeded();
          expect(shopPayment.stripeNavigations()).toBe(1);
        });
      },
    );

    test(
      'visitor should be told a price changed before paying and see the basket updated',
      {
        tag: ['@acceptance', '@local-sign-in', '@stripe-paid'],
        annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ publishedProduct, productPage, basketPage, checkoutPage, shopPayment }) => {
        await test.step('Given the organiser has published a product at €30.00 with stock in size M (setup)', () => {
          givenSwitchedOn();
        });

        await test.step("And a visitor's basket holds one of size M and is at checkout with valid details", async () => {
          const buyer = newAccountIdentity();
          await productPage.goToPublishedProduct(publishedProduct.slug);
          await productPage.chooseSize('M');
          await productPage.addToBasket();
          await basketPage.openFromNavigation();
          await basketPage.goToCheckout();
          await checkoutPage.fillGuestDetails({
            name: buyer.displayName,
            email: buyer.email,
            line1: '1 Test Street',
            town: 'Galway',
            county: 'Galway',
          });
        });

        await test.step('When the organiser changes the price to €32.00', async () => {
          await publishedProduct.changePrice(NEW_PRICE_CENTS);
        });

        await test.step('And the visitor asks to pay', async () => {
          await checkoutPage.pay();
        });

        await test.step('Then the visitor is told the price changed', async () => {
          await checkoutPage.expectToldPriceChanged(publishedProduct.name, 'M', NEW_PRICE_TEXT);
        });

        await test.step('And the basket shows the line at €32.00', async () => {
          await basketPage.openFromNavigation();
          await basketPage.expectSingleLinePrice(NEW_PRICE_TEXT);
        });

        await test.step("And the visitor is not taken to Stripe's payment page", () => {
          expect(shopPayment.stripeNavigations()).toBe(0);
        });

        await test.step('And the product still shows its full stock in size M', async () => {
          expect(await publishedProduct.availableIn('M')).toBe(publishedProduct.stock['M']);
        });
      },
    );
  },
);
