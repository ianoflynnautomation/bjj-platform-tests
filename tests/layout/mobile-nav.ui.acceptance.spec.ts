// spec: specs/features/layout.md
// seed: tests/agents/seed.spec.ts
import { test, expect } from '@ui/fixtures';
import { HEADER_NAV_LINKS } from '@ui/pages/sections/header.constants';
import { gotoAppShell } from '@ui/support';
import { squash } from '@squash/annotations';

const mobileToggle = 'navigation-mobile-toggle';
const mobilePanel = 'navigation-mobile-panel';

const NARROWEST_PHONE_WIDTH = 320;
const COMMON_PHONE_WIDTH = 390;
const PHONE_HEIGHT = 700;

test.describe(
  'Mobile navigation UI acceptance',
  { tag: ['@layout', '@navigation', '@ui', '@mobile', '@squash'] },
  () => {
    test(
      'visitor should see every section link after opening the mobile menu',
      {
        tag: '@acceptance',
        annotation: squash({ weight: 'medium', status: 'approved', nature: 'functional', type: 'regression' }),
      },
      async ({ page }) => {
        await test.step('When a visitor opens Competitions', async () => {
          await gotoAppShell(page, '/competitions');
        });

        await test.step('And the visitor opens the mobile menu', async () => {
          await page.getByTestId(mobileToggle).click();
        });

        await test.step('Then every section link is shown', async () => {
          const panel = page.getByTestId(mobilePanel);
          await expect(panel).toBeVisible();
          for (const { name, path } of HEADER_NAV_LINKS) {
            await expect(panel.getByRole('link', { name, exact: true })).toHaveAttribute('href', path);
          }
        });
      },
    );

    test(
      'visitor on a phone should reach the basket from the header',
      {
        tag: '@acceptance',
        annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ page, headerSection }) => {
        const atEachWidth = async (check: () => Promise<void>) => {
          for (const width of [NARROWEST_PHONE_WIDTH, COMMON_PHONE_WIDTH]) {
            await page.setViewportSize({ width, height: PHONE_HEIGHT });
            await check();
          }
        };

        await test.step('Given merch is on and the viewport is 320px, then 390px, wide', async () => {
          // The auto fixture pins `Merch` on. Both widths are checked on the one page below.
          await page.setViewportSize({ width: NARROWEST_PHONE_WIDTH, height: PHONE_HEIGHT });
        });

        await test.step('When the visitor opens the default page', async () => {
          await gotoAppShell(page, '/');
        });

        await test.step('Then the basket link is visible in the header bar without opening the menu', async () => {
          await atEachWidth(() => headerSection.expectBasketInBar());
        });

        await test.step('And there is no Support button in the header', async () => {
          await atEachWidth(() => headerSection.expectNoSupportControl());
        });
      },
    );

    for (const { name, path } of HEADER_NAV_LINKS) {
      test(
        `visitor should open ${path} and close the menu by selecting "${name}" in the mobile menu`,
        {
          tag: '@acceptance',
          annotation: squash({ weight: 'medium', status: 'approved', nature: 'functional', type: 'regression' }),
        },
        async ({ page }) => {
          await test.step('When a visitor opens Competitions', async () => {
            await gotoAppShell(page, '/competitions');
          });

          await test.step('And the visitor opens the mobile menu', async () => {
            await page.getByTestId(mobileToggle).click();
          });

          const panel = page.getByTestId(mobilePanel);

          await test.step(`And the visitor selects "${name}"`, async () => {
            await panel.getByRole('link', { name, exact: true }).click();
          });

          await test.step(`Then ${path} opens and the menu closes`, async () => {
            await expect(page).toHaveURL(new RegExp(`${path}(?:[/?#]|$)`));
            await expect(panel).toBeHidden();
          });
        },
      );
    }
  },
);
