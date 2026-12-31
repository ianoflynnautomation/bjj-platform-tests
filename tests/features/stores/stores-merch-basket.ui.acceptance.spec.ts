// spec: specs/features/shop.md
// seed: tests/agents/seed.spec.ts
import { newAccountIdentity } from '@api/support';
import { squash } from '@squash/annotations';
import { merchTestConfig, test } from './fixtures';
import { merchSwitchedOnGiven } from './merch-switched-on-ui';
import { SEEDED_PRODUCT_HARP_RASHGUARD, SEEDED_PRODUCT_LOGO_T_SHIRT, SEEDED_RASHGUARD } from './seeded';
import { eurosFromCents, fetchDeliveryFeeCents } from './shop-delivery';

const RASHGUARD = SEEDED_PRODUCT_HARP_RASHGUARD;
const T_SHIRT = SEEDED_PRODUCT_LOGO_T_SHIRT;
const SIZE = SEEDED_RASHGUARD.inStockSize;
const PRICE_OF_ONE = eurosFromCents(RASHGUARD.priceCents);
const PRICE_OF_TWO = eurosFromCents(RASHGUARD.priceCents * 2);

test.use(merchTestConfig);

test.describe(
  'Stores UI acceptance: merch basket',
  { tag: ['@stores', '@ui', '@desktop', '@merch-on', '@squash'] },
  () => {
    const givenSwitchedOn = merchSwitchedOnGiven();

    test(
      'visitor should see the size they chose in the basket with its price and a running total',
      {
        tag: ['@acceptance'],
        annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ productPage, basketPage }) => {
        await test.step('Given the merch shop is switched on', () => {
          givenSwitchedOn();
        });

        await test.step('When a visitor chooses an in-stock size of the seeded rashguard and adds it to the basket twice', async () => {
          await productPage.addSizeToBasket(RASHGUARD.slug, SIZE);
          await productPage.addToBasket();
        });

        await test.step('And opens the basket', async () => {
          await basketPage.openFromNavigation();
        });

        await test.step('Then the basket lists the rashguard in that size with a quantity of 2', async () => {
          await basketPage.expectSingleLine(RASHGUARD.name, SIZE, 2);
        });

        await test.step('And it shows the item price and a line total of twice that price', async () => {
          await basketPage.expectSingleLinePrice(PRICE_OF_ONE);
          await basketPage.expectSingleLineTotal(PRICE_OF_TWO);
        });

        await test.step('And the basket total equals the line total', async () => {
          await basketPage.expectBasketTotal(PRICE_OF_TWO);
        });

        await test.step('And the basket icon in the navigation shows 2 items', async () => {
          await basketPage.expectNavigationCount(2);
        });
      },
    );

    test(
      'visitor should see the basket total follow a change of quantity',
      {
        tag: ['@acceptance'],
        annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ productPage, basketPage }) => {
        await test.step('Given the merch shop is switched on', () => {
          givenSwitchedOn();
        });

        await test.step("And the visitor's basket holds one of an in-stock size of the seeded rashguard", async () => {
          await productPage.addSizeToBasket(RASHGUARD.slug, SIZE);
          await basketPage.openFromNavigation();
          await basketPage.expectSingleLineTotal(PRICE_OF_ONE);
        });

        await test.step('When the visitor raises its quantity to 2 in the basket', async () => {
          await basketPage.changeQuantity(RASHGUARD.name, 2);
        });

        await test.step('Then the line total and the basket total are twice the price', async () => {
          await basketPage.expectSingleLineTotal(PRICE_OF_TWO);
          await basketPage.expectBasketTotal(PRICE_OF_TWO);
        });
      },
    );

    test(
      'visitor should see an item leave the basket when removing it',
      {
        tag: ['@acceptance'],
        annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ productPage, basketPage }) => {
        await test.step('Given the merch shop is switched on', () => {
          givenSwitchedOn();
        });

        await test.step("And the visitor's basket holds the seeded rashguard and the seeded t-shirt", async () => {
          await productPage.addSizeToBasket(RASHGUARD.slug, SIZE);
          await productPage.addSizeToBasket(T_SHIRT.slug, SIZE);
          await basketPage.openFromNavigation();
          await basketPage.expectBasketTotal(eurosFromCents(RASHGUARD.priceCents + T_SHIRT.priceCents));
        });

        await test.step('When the visitor removes the t-shirt', async () => {
          await basketPage.removeLine(T_SHIRT.name);
        });

        await test.step('Then only the rashguard is left in the basket', async () => {
          await basketPage.expectSingleLine(RASHGUARD.name, SIZE, 1);
        });

        await test.step("And the basket total is the rashguard's line total", async () => {
          await basketPage.expectSingleLineTotal(PRICE_OF_ONE);
          await basketPage.expectBasketTotal(PRICE_OF_ONE);
        });
      },
    );

    test(
      'visitor should not be able to put more of a size in the basket than is available',
      {
        tag: ['@acceptance', '@local-sign-in'],
        annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ publishedProduct, productPage, basketPage }) => {
        const stock = publishedProduct.stock['M'] ?? 0;

        await test.step('Given the organiser has published a product with 5 of size M in stock (setup)', () => {
          givenSwitchedOn();
        });

        await test.step("And the visitor's basket holds one of size M", async () => {
          await productPage.addSizeToBasket(publishedProduct.slug, 'M');
          await basketPage.openFromNavigation();
        });

        await test.step('When the visitor raises its quantity as far as the basket allows', async () => {
          await basketPage.raiseQuantityAsFarAsOffered(publishedProduct.name);
        });

        await test.step('Then the quantity stops at 5', async () => {
          await basketPage.expectSingleLine(publishedProduct.name, 'M', stock);
        });

        await test.step('And the basket offers no higher quantity', async () => {
          await basketPage.expectQuantitiesOfferedUpTo(publishedProduct.name, stock);
        });

        await test.step('And the line total is five times the price', async () => {
          await basketPage.expectSingleLineTotal(eurosFromCents(publishedProduct.priceCents * stock));
        });
      },
    );

    test(
      'visitor should be told an item sold out before paying',
      {
        tag: ['@acceptance', '@local-sign-in'],
        annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ publishedProduct, productPage, basketPage }) => {
        await test.step('Given the organiser has published a product with stock in size M (setup)', () => {
          givenSwitchedOn();
        });

        await test.step('And a visitor has one of size M in their basket', async () => {
          await productPage.addSizeToBasket(publishedProduct.slug, 'M');
        });

        await test.step('When the organiser sets the stock of M to 0', async () => {
          await publishedProduct.sellOut();
        });

        await test.step('And the visitor opens the basket', async () => {
          await basketPage.goTo();
        });

        await test.step('Then the line is marked sold out', async () => {
          await basketPage.expectLineSoldOut(publishedProduct.name);
        });

        await test.step('And the visitor cannot go on to checkout until they remove it', async () => {
          await basketPage.expectNoCheckoutControl();
        });
      },
    );

    test(
      'visitor should see the items, the delivery fee and the full amount before paying',
      {
        tag: ['@acceptance'],
        annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ productPage, basketPage, checkoutPage, playwright }) => {
        const deliveryCents = await fetchDeliveryFeeCents(playwright);
        const total = eurosFromCents(RASHGUARD.priceCents + deliveryCents);

        await test.step('Given the merch shop is switched on', () => {
          givenSwitchedOn();
        });

        await test.step("And the visitor's basket holds one of the seeded rashguard", async () => {
          await productPage.addSizeToBasket(RASHGUARD.slug, SIZE);
        });

        await test.step('When the visitor goes to checkout', async () => {
          await basketPage.openFromNavigation();
          await basketPage.goToCheckout();
        });

        await test.step('Then the order summary shows the items total, the delivery fee and their sum', async () => {
          await checkoutPage.expectOrderSummary(PRICE_OF_ONE, eurosFromCents(deliveryCents), total);
        });

        await test.step('And the pay button names that sum', async () => {
          await checkoutPage.expectPayButtonNames(total);
        });

        await test.step('And the visitor is asked for a name, an email and a delivery address', async () => {
          await checkoutPage.expectAsksForNameEmailAndAddress();
        });
      },
    );

    test(
      'visitor should be asked for a Northern Ireland postcode when choosing Northern Ireland',
      {
        tag: ['@acceptance'],
        annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ productPage, basketPage, checkoutPage }) => {
        await test.step('Given the merch shop is switched on', () => {
          givenSwitchedOn();
        });

        await test.step('And the visitor is at checkout with one item in the basket', async () => {
          const buyer = newAccountIdentity();
          await productPage.addSizeToBasket(RASHGUARD.slug, SIZE);
          await basketPage.openFromNavigation();
          await basketPage.goToCheckout();
          await checkoutPage.fillGuestDetails({
            name: buyer.displayName,
            email: buyer.email,
            line1: '1 Test Street',
            town: 'Belfast',
            county: 'Antrim',
          });
        });

        await test.step('When the visitor chooses Northern Ireland and gives the postcode "SW1A 1AA"', async () => {
          await checkoutPage.chooseNorthernIreland('SW1A 1AA');
        });

        await test.step('And asks to pay', async () => {
          await checkoutPage.pay();
        });

        await test.step('Then the form says a Northern Ireland postcode starting with BT is needed', async () => {
          await checkoutPage.expectNorthernIrelandPostcodeNeeded();
        });

        await test.step('And the visitor stays on the checkout page', async () => {
          await checkoutPage.expectStillAtCheckout();
        });
      },
    );
  },
);
