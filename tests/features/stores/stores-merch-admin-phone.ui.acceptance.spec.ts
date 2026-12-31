// spec: specs/features/shop.md
// seed: tests/agents/seed.spec.ts
import { expect, test, merchTestConfig } from './fixtures';
import { featureSwitchedOnGiven } from '@api/support';
import type { TabFit } from '@ui/pages/stores/stores.types';
import { squash } from '@squash/annotations';

const SMALL_PHONE_WIDTH = 320;
const PHONE_WIDTH = 375;
const PHONE_WIDTHS = [SMALL_PHONE_WIDTH, PHONE_WIDTH];
const ADMIN_TABS = ['Overview', 'Competitions', 'Shop', 'Sales'];
const SHOP_TABS = ['Products', 'Orders', 'Settings'];

test.use(merchTestConfig);

// `@admin` keeps this off the iPhone project, as for the admin's own phone tests: WebKit drops the staff cookie locally.
test.describe(
  'Stores UI acceptance: shop admin on a phone',
  { tag: ['@stores', '@admin', '@ui', '@mobile', '@squash'] },
  () => {
    const givenSwitchedOn = featureSwitchedOnGiven('Competitions', 'Merch');

    test(
      'organiser should see every admin tab on a phone',
      {
        tag: ['@acceptance', '@local-sign-in', '@competitions-on', '@merch-on'],
        annotation: squash({
          weight: 'medium',
          status: 'work in progress',
          nature: 'non functional',
          type: 'regression',
        }),
      },
      async ({ shopAdminPage, organiser: _organiser }) => {
        const sales: TabFit[] = [];
        const shop: TabFit[] = [];

        await test.step('Given a phone-sized screen, 320 and 375 pixels wide (setup)', () => {
          // Each page is opened once at each width below.
          givenSwitchedOn();
        });

        await test.step("When the organiser opens the admin area's Sales tab", async () => {
          for (const width of PHONE_WIDTHS) sales.push(await shopAdminPage.measureSalesTabs(width));
        });

        await test.step('And then the Shop tab', async () => {
          for (const width of PHONE_WIDTHS) shop.push(await shopAdminPage.measureShopTabs(width));
        });

        await test.step('Then on each page every tab is visible within the screen', () => {
          for (const { names } of sales) expect(names).toEqual(expect.arrayContaining(ADMIN_TABS));
          for (const { names } of shop) expect(names).toEqual(expect.arrayContaining([...ADMIN_TABS, ...SHOP_TABS]));
          expect([...sales, ...shop].flatMap(({ offScreen }) => offScreen)).toEqual([]);
        });

        await test.step('And neither page scrolls sideways', () => {
          expect([...sales, ...shop].map(({ sidewaysScroll }) => sidewaysScroll)).toEqual([0, 0, 0, 0]);
        });
      },
    );
  },
);
