// spec: specs/features/shop.md
// seed: tests/agents/seed.spec.ts
import { expect, test, merchTestConfig } from './fixtures';
import { merchSwitchedOnGiven } from './merch-switched-on-ui';
import { eurosFromCents } from './shop-delivery';
import { OrderStatus } from '@api/features/stores/orders-admin.service';
import { newAccountIdentity } from '@api/support';
import { squash } from '@squash/annotations';

const SIZE = 'M';
const TWO = 2;
/** The product is published with 5 in stock, so an order for two leaves 3. */
const FULL_STOCK = 5;
const LEFT_AFTER_TWO = 3;

/** Today in Ireland, `YYYY-MM-DD`: the date the export is named by. */
const irishToday = (): string => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Dublin' }).format(new Date());

test.use(merchTestConfig);

test.describe(
  'Stores UI acceptance: merch orders list',
  { tag: ['@stores', '@ui', '@desktop', '@merch-on', '@squash'] },
  () => {
    // `@stripe-paid` tests run only in the one-worker `chromium-desktop-stripe` project (src/ui/config/playwright.ts).
    const givenSwitchedOn = merchSwitchedOnGiven();

    test(
      'organiser should see a started order in the orders list with its items, amount and shopper',
      {
        tag: ['@acceptance', '@local-sign-in', '@stripe-paid'],
        annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ publishedProduct, shopOrders, shopAdminPage, organiser: _organiser }) => {
        await test.step('Given the organiser has published a product with stock (setup)', () => {
          givenSwitchedOn();
        });

        const order =
          await test.step('And a visitor has started a checkout for one of it with a unique email, and left it unpaid', () =>
            shopOrders.start(1));

        await test.step("When the organiser opens the shop admin's Orders tab", async () => {
          await shopAdminPage.goToSignedIn();
          await shopAdminPage.openOrdersTab();
        });

        await test.step('Then the order is listed, newest first, as "Waiting for payment"', async () => {
          await shopAdminPage.expectOrderStatus(order.orderNumber, 'Waiting for payment');
          const dates = await shopAdminPage.listedOrderDates(order.orderNumber);
          expect(dates).toEqual([...dates].sort((a, b) => b - a));
        });

        await test.step("And it shows the product, size and quantity, the total, the shopper's name and email, and the delivery address", async () => {
          await shopAdminPage.expectOrderDetails(order.orderNumber, {
            item: `${publishedProduct.name}, ${order.size} × ${order.quantity}`,
            total: eurosFromCents(order.totalCents),
            name: order.name,
            email: order.email,
            address: order.address,
          });
        });

        await test.step('And it offers neither "Mark dispatched" nor "Cancel and refund"', async () => {
          await shopAdminPage.expectOrderOffersNoAction(order.orderNumber);
        });
      },
    );

    test(
      'organiser should see only the orders of the status they filter by',
      {
        tag: ['@acceptance', '@local-sign-in', '@stripe-paid'],
        annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ shopOrders, shopAdminPage, organiser: _organiser }) => {
        let paid: string[] = [];

        const order = await test.step('Given a visitor has started a checkout and left it unpaid (setup)', () => {
          givenSwitchedOn();
          return shopOrders.start(1);
        });

        await test.step('When the organiser shows only "Paid, to send" orders', async () => {
          await shopAdminPage.goToSignedIn();
          await shopAdminPage.openOrdersTab();
          await shopAdminPage.showOnlyOrdersWithStatus('Paid, to send');
          // Read while this filter shows them: the next filter hides them.
          paid = await shopAdminPage.listedOrderNumbers();
        });

        await test.step('And then shows only "Waiting for payment" orders', async () => {
          await shopAdminPage.showOnlyOrdersWithStatus('Waiting for payment');
        });

        await test.step('Then the started order is not listed among the paid ones', () => {
          expect(paid).not.toContain(order.orderNumber);
        });

        await test.step('And it is listed among those waiting for payment', async () => {
          await shopAdminPage.expectOrderStatus(order.orderNumber, 'Waiting for payment');
        });
      },
    );

    test(
      'organiser should download the orders as a CSV file that lists the started order',
      {
        tag: ['@acceptance', '@local-sign-in', '@stripe-paid'],
        annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ shopOrders, shopAdminPage, organiser: _organiser }) => {
        const order =
          await test.step('Given a visitor has started a checkout with a unique email and left it unpaid (setup)', () => {
            givenSwitchedOn();
            return shopOrders.start(1);
          });

        const dayBefore = irishToday();

        const file = await test.step('When the organiser exports the orders from the Orders tab', async () => {
          await shopAdminPage.goToSignedIn();
          await shopAdminPage.openOrdersTab();
          return shopAdminPage.exportOrders();
        });

        const [header = '', ...rows] = file.text.split('\r\n');

        await test.step("Then a file named for today's date is downloaded", () => {
          // Both dates, in case midnight passed during the export.
          expect([`order-${dayBefore}.csv`, `order-${irishToday()}.csv`]).toContain(file.name);
        });

        await test.step('And its first line names the columns', () => {
          expect(header.split(',')).toEqual(expect.arrayContaining(['number', 'email']));
        });

        await test.step("And a row holds the order's number and the shopper's email", () => {
          const matching = rows.filter(row => row.startsWith(`${order.orderNumber},`));
          expect(matching).toEqual([expect.stringContaining(`,${order.email},`)]);
        });
      },
    );
  },
);

test.describe(
  'Stores UI acceptance: paid merch orders',
  { tag: ['@stores', '@ui', '@desktop', '@merch-on', '@squash'] },
  () => {
    const givenSwitchedOn = merchSwitchedOnGiven();

    test(
      'shopper should get a confirmed order after paying, with the stock of each size reduced',
      {
        tag: ['@acceptance', '@local-sign-in', '@stripe-paid'],
        annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({
        publishedProduct,
        productPage,
        basketPage,
        checkoutPage,
        checkoutCompletePage,
        shopPayment,
        shopOrders,
      }) => {
        await test.step('Given the organiser has published a product with stock in size M (setup)', () => {
          givenSwitchedOn();
        });

        await test.step('And a visitor has two of size M in their basket', async () => {
          await productPage.addSizeToBasket(publishedProduct.slug, SIZE);
          await basketPage.openFromNavigation();
          await basketPage.changeQuantity(publishedProduct.name, TWO);
        });

        const payment =
          await test.step('When the visitor checks out as a guest and Stripe confirms the payment', async () => {
            const buyer = newAccountIdentity();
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
            await leaving;
            return shopOrders.pay(shopPayment.lastStartedOrder());
          });

        const order = shopPayment.lastStartedOrder();

        await test.step('And the visitor returns from payment', async () => {
          await checkoutCompletePage.returnFromStripe(await shopOrders.returnAddress(order));
        });

        await test.step('Then the page thanks them, gives the order number and says the payment is confirmed', async () => {
          await checkoutCompletePage.expectThanksForPaidOrder(order.orderNumber);
        });

        await test.step('And the product shows 3 left in size M', async () => {
          expect(await publishedProduct.availableIn(SIZE)).toBe(LEFT_AFTER_TWO);
        });

        await test.step("And the organiser's orders list the order as paid, for the amount the session charged", async () => {
          const paid = await shopOrders.listed(OrderStatus.CONFIRMED);
          expect(paid.filter(({ number }) => number === order.orderNumber)).toEqual([
            expect.objectContaining({ totalCents: payment.amountCents }),
          ]);
        });
      },
    );

    test(
      'shopper should be charged nothing and see the stock back on sale after leaving the payment page',
      {
        tag: ['@acceptance', '@local-sign-in', '@stripe-paid'],
        annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({
        publishedProduct,
        productPage,
        basketPage,
        checkoutPage,
        checkoutCompletePage,
        shopPayment,
        shopOrders,
      }) => {
        await test.step('Given the organiser has published a product with stock in size M (setup)', () => {
          givenSwitchedOn();
        });

        await test.step('And a visitor has started paying for two of size M', async () => {
          const buyer = newAccountIdentity();
          await productPage.addSizeToBasket(publishedProduct.slug, SIZE);
          await basketPage.openFromNavigation();
          await basketPage.changeQuantity(publishedProduct.name, TWO);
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
          await leaving;
          // The stock really was held, so its return below means something.
          expect(await publishedProduct.availableIn(SIZE)).toBe(LEFT_AFTER_TWO);
        });

        await test.step('When the visitor leaves the payment page and Stripe ends the session', async () => {
          const order = shopPayment.lastStartedOrder();
          await shopOrders.leaveUnpaid(order);
          await checkoutCompletePage.returnFromStripe(await shopOrders.returnAddress(order));
        });

        await test.step('Then the page says the order was not paid and nothing was charged', async () => {
          await checkoutCompletePage.expectNotPaid();
        });

        await test.step('And it offers "Back to basket"', async () => {
          await checkoutCompletePage.expectBackToBasketOffered();
        });

        await test.step('And the product shows 5 left in size M again', async () => {
          expect(await publishedProduct.availableIn(SIZE)).toBe(FULL_STOCK);
        });
      },
    );

    test(
      'organiser should mark a paid order dispatched with a tracking reference',
      {
        tag: ['@acceptance', '@local-sign-in', '@stripe-paid'],
        annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ shopOrders, shopAdminPage, organiser: _organiser }, testInfo) => {
        const trackingReference = `PW-${testInfo.testId}`;

        const order = await test.step("Given a paid order for the test's own product (setup)", () => {
          givenSwitchedOn();
          return shopOrders.startPaid(1);
        });

        await test.step('When the organiser marks it dispatched with a tracking reference', async () => {
          await shopAdminPage.goToSignedIn();
          await shopAdminPage.openOrdersTab();
          await shopAdminPage.markDispatched(order.orderNumber, trackingReference);
        });

        await test.step('Then the organiser is told it is marked dispatched and the shopper was emailed', async () => {
          await shopAdminPage.expectOrdersNotice(
            `${order.orderNumber} is marked dispatched and the shopper was emailed.`,
          );
        });

        await test.step('And the order is listed as "Dispatched" with that tracking reference', async () => {
          await shopAdminPage.expectOrderStatus(order.orderNumber, 'Dispatched', `Tracking: ${trackingReference}`);
        });
      },
    );

    test(
      'organiser should cancel a paid order with a full refund and see its stock back on sale',
      {
        tag: ['@acceptance', '@local-sign-in', '@stripe-paid'],
        annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ publishedProduct, shopOrders, shopAdminPage, organiser: _organiser }) => {
        const order =
          await test.step("Given a paid order for two of the test's own product in size M (setup)", async () => {
            givenSwitchedOn();
            return shopOrders.startPaid(TWO);
          });

        const charged = order.payment.amountCents;

        const question = await test.step('When the organiser cancels it with a refund and confirms', async () => {
          await shopAdminPage.goToSignedIn();
          await shopAdminPage.openOrdersTab();
          return shopAdminPage.cancelWithRefund(order.orderNumber);
        });

        await test.step('Then the confirmation named the order and its full amount before the organiser confirmed', () => {
          expect(question).toContain(`Cancel ${order.orderNumber} and refund ${eurosFromCents(charged)} in full`);
        });

        await test.step('And the order is listed as "Refunded"', async () => {
          await shopAdminPage.expectOrderStatus(order.orderNumber, 'Refunded', 'Refund completed');
        });

        await test.step('And Stripe holds a refund of the full amount for that payment', async () => {
          expect(await shopOrders.refundsAtStripe(order.payment)).toEqual([{ amount: charged, status: 'succeeded' }]);
        });

        await test.step("And the product's stock of size M is back to what it was before the order", async () => {
          expect(await publishedProduct.availableIn(SIZE)).toBe(publishedProduct.stock[SIZE]);
        });
      },
    );

    test(
      'organiser should be warned that the goods left before refunding a dispatched order, and its stock should stay out',
      {
        tag: ['@acceptance', '@local-sign-in', '@stripe-paid'],
        annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ publishedProduct, shopOrders, shopAdminPage, organiser: _organiser }) => {
        let stockAfterOrder = 0;

        const order =
          await test.step("Given a paid order for the test's own product, marked dispatched (setup)", async () => {
            givenSwitchedOn();
            const paid = await shopOrders.startPaid(1);
            await shopOrders.dispatch(paid);
            stockAfterOrder = await publishedProduct.availableIn(SIZE);
            return paid;
          });

        const question =
          await test.step('When the organiser cancels it with a refund and confirms the warning', async () => {
            await shopAdminPage.goToSignedIn();
            await shopAdminPage.openOrdersTab();
            return shopAdminPage.cancelWithRefund(order.orderNumber);
          });

        await test.step('Then the warning said the goods had left and the stock would not come back', () => {
          const amount = eurosFromCents(order.payment.amountCents);
          expect(question).toBe(
            `${order.orderNumber} was already dispatched: the goods have left. Refund ${amount} in full anyway? Its stock will not come back on sale.`,
          );
        });

        await test.step('And the order is listed as "Refunded"', async () => {
          await shopAdminPage.expectOrderStatus(order.orderNumber, 'Refunded');
        });

        await test.step("And the product's stock is unchanged by the refund", async () => {
          expect(stockAfterOrder).toBe((publishedProduct.stock[SIZE] ?? 0) - 1);
          expect(await publishedProduct.availableIn(SIZE)).toBe(stockAfterOrder);
        });
      },
    );
  },
);
