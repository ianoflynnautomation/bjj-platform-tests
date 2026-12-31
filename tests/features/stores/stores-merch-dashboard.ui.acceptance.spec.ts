// spec: specs/features/shop.md
// seed: tests/agents/seed.spec.ts
import { expect, test, merchTestConfig } from './fixtures';
import { daysBefore, irishToday } from './irish-date';
import { merchSwitchedOnGiven } from './merch-switched-on-ui';
import { eurosFromCents } from './shop-delivery';
import { SHOP_ADMIN } from '@ui/pages/stores/stores.constants';
import { squash } from '@squash/annotations';

const { dashboard } = SHOP_ADMIN;
/** "Last 7 days" includes today, so it starts six days before. */
const DAYS_BEFORE_TODAY = 6;
const HALF_OF_THE_DROP = 5;
const ALL_UNITS_SOLD = 3;

test.use(merchTestConfig);

test.describe(
  'Stores UI acceptance: sales dashboard',
  { tag: ['@stores', '@ui', '@desktop', '@merch-on', '@squash'] },
  () => {
    const givenSwitchedOn = merchSwitchedOnGiven();

    test(
      'organiser should see the dates of the period they pick',
      {
        tag: ['@acceptance', '@local-sign-in'],
        annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ shopAdminPage, organiser: _organiser }) => {
        await test.step('Given the merch shop is switched on (setup)', () => {
          givenSwitchedOn();
        });

        const today = irishToday();

        const first = await test.step("When the organiser opens the admin area's Sales tab", async () => {
          await shopAdminPage.goToSignedIn();
          await shopAdminPage.openSalesTab();
          // Read before the pick below replaces it.
          return shopAdminPage.readSalesSummary();
        });

        await test.step('And picks "Last 7 days"', async () => {
          await shopAdminPage.pickSalesPeriod('Last 7 days');
        });

        await test.step(`Then the dashboard first shows today's date and the four totals: "Paid orders", "Money taken", "Refunded" and "Net sales"`, () => {
          expect(first).toEqual({ range: today, totals: ['Paid orders', 'Money taken', 'Refunded', 'Net sales'] });
        });

        await test.step('And after the pick it shows the period from six days before today to today', async () => {
          await shopAdminPage.expectSalesRange(`${daysBefore(today, DAYS_BEFORE_TODAY)} to ${today}`);
        });
      },
    );

    test(
      'visitor should see the organiser sign-in when opening the dashboard without signing in',
      {
        tag: ['@acceptance', '@local-sign-in'],
        annotation: squash({ weight: 'high', status: 'work in progress', nature: 'security', type: 'regression' }),
      },
      async ({ shopAdminPage }) => {
        await test.step('Given the merch shop is switched on and nobody is signed in', () => {
          givenSwitchedOn();
        });

        const figureRequests = await test.step('When a visitor opens `/admin/shop/dashboard`', () =>
          shopAdminPage.goToDashboardSignedOut());

        await test.step('Then they are asked to sign in as the organiser', async () => {
          await shopAdminPage.expectSignInPrompt();
        });

        await test.step('And no sales figure or stock row is shown', async () => {
          await shopAdminPage.expectNoSalesOrStockShown();
          expect(figureRequests).toEqual([]);
        });
      },
    );
  },
);

// These start or pay orders, so they run only in the one-worker `chromium-desktop-stripe` project.
test.describe(
  'Stores UI acceptance: sales dashboard with orders',
  { tag: ['@stores', '@ui', '@desktop', '@merch-on', '@squash'] },
  () => {
    const givenSwitchedOn = merchSwitchedOnGiven();

    test.describe('with stock either side of the low line', () => {
      test.use({ productStock: { M: 20, L: 3, XL: 0 } });

      test(
        'organiser should see the stock left of each size with low and sold-out sizes marked',
        {
          tag: ['@acceptance', '@local-sign-in', '@stripe-paid'],
          annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
        },
        async ({ publishedProduct: { name }, shopOrders, shopAdminPage, organiser: _organiser }) => {
          await test.step('Given the organiser has created and published a product with 20 of M, 3 of L and none of XL (setup)', () => {
            givenSwitchedOn();
          });

          await test.step('And a visitor has started a checkout for 2 of M and left it unpaid', async () => {
            await shopOrders.start(2);
          });

          await test.step("When the organiser opens the admin area's Sales tab", async () => {
            await shopAdminPage.goToSignedIn();
            await shopAdminPage.openSalesTab();
          });

          await test.step(`Then the product's M row shows 18 left and "In stock"`, async () => {
            await shopAdminPage.expectStockRows([{ product: name, size: 'M', left: 18, status: dashboard.inStock }]);
          });

          await test.step('And its L row shows 3 left and "Low"', async () => {
            await shopAdminPage.expectStockRows([{ product: name, size: 'L', left: 3, status: dashboard.low }]);
          });

          await test.step('And its XL row shows 0 left and "Sold out"', async () => {
            await shopAdminPage.expectStockRows([{ product: name, size: 'XL', left: 0, status: dashboard.soldOut }]);
          });
        },
      );
    });

    test.describe('with 10 of one size', () => {
      test.use({ productStock: { S: 10 } });

      test(
        'organiser should see what is left of a size drop after a checkout holds it, on coming back to the dashboard',
        {
          tag: ['@acceptance', '@local-sign-in', '@stripe-paid'],
          annotation: squash({
            weight: 'medium',
            status: 'work in progress',
            nature: 'functional',
            type: 'regression',
          }),
        },
        async ({ publishedProduct: { name }, shopOrders, shopAdminPage, organiser: _organiser }) => {
          await test.step('Given the organiser has created and published a product with 10 of S (setup)', () => {
            givenSwitchedOn();
          });

          await test.step("And the organiser has opened the admin area's Sales tab, which shows 10 of S left", async () => {
            await shopAdminPage.goToSignedIn();
            await shopAdminPage.openSalesTab();
            await shopAdminPage.expectStockRows([{ product: name, size: 'S', left: 10, status: dashboard.inStock }]);
          });

          await test.step('When a visitor starts a checkout for 5 of S and leaves it unpaid', async () => {
            await shopOrders.start(HALF_OF_THE_DROP, 'S');
          });

          await test.step("And the organiser opens the admin area's Shop tab and then the Sales tab again", async () => {
            await shopAdminPage.openShopTab();
            await shopAdminPage.openSalesTab();
          });

          await test.step(`Then the product's S row shows 5 left and "Low"`, async () => {
            await shopAdminPage.expectStockRows([{ product: name, size: 'S', left: 5, status: dashboard.low }]);
          });
        },
      );
    });

    test.describe('with two sizes sold', () => {
      test.use({ productStock: { M: 5, L: 5 } });

      test(
        'organiser should see the units and money of each size among the best sellers',
        {
          tag: ['@acceptance', '@local-sign-in', '@stripe-paid'],
          annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
        },
        async ({ publishedProduct: { name, priceCents }, shopOrders, shopAdminPage, organiser: _organiser }) => {
          const money = (units: number): string => eurosFromCents(priceCents * units);
          const sold = {
            sizes: [`M: 2 (${money(2)})`, `L: 1 (${money(1)})`],
            units: ALL_UNITS_SOLD,
            money: money(ALL_UNITS_SOLD),
          };

          await test.step("Given visitors have paid for two of M and one of L of the test's own product (setup)", async () => {
            givenSwitchedOn();
            await shopOrders.startPaid(2, 'M');
            await shopOrders.startPaid(1, 'L');
          });

          await test.step('When the organiser opens the Sales tab and picks "This year"', async () => {
            await shopAdminPage.goToSignedIn();
            await shopAdminPage.openSalesTab();
            await shopAdminPage.pickSalesPeriod('This year');
          });

          await test.step("Then a best seller's row shows each size it sold with its units and the money those units took", async () => {
            const today = irishToday();
            await shopAdminPage.expectSalesRange(
              today.endsWith('-01-01') ? today : `${today.slice(0, 'YYYY'.length)}-01-01 to ${today}`,
            );
            await shopAdminPage.expectBestSellerSizes(name, sold);
          });

          await test.step("And the row's units and money are the sums of its sizes", async () => {
            await shopAdminPage.expectBestSellerSums(name, sold);
          });
        },
      );
    });
  },
);
