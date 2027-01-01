// spec: specs/features/layout.md
// seed: tests/agents/seed.spec.ts
import { test as core, expect } from '@ui/fixtures';
import { pageFixture } from '@ui/fixtures/page-fixture';
import { CompetitionsPage } from '@ui/pages/competitions/competitions.page';
import { FOOTER_QUICK_LINKS } from '@ui/pages/sections/footer.constants';
import { SHOP_NAV_LINK } from '@ui/pages/sections/header.constants';
import { StoresPage } from '@ui/pages/stores/stores.page';
import { gotoAppShell } from '@ui/support';
import { squash } from '@squash/annotations';
import { SEEDED_FEATURED_COMPETITIONS } from '../features/competitions/seeded';
import { SEEDED_PRODUCT_HARP_RASHGUARD } from '../features/stores/seeded';

const test = core.extend<{ competitionsPage: CompetitionsPage; storesPage: StoresPage }>({
  competitionsPage: pageFixture(CompetitionsPage),
  storesPage: pageFixture(StoresPage),
});

test.describe('Footer UI acceptance', { tag: ['@layout', '@footer', '@ui', '@desktop', '@squash'] }, () => {
  for (const { name, path } of FOOTER_QUICK_LINKS) {
    test(
      `visitor should open ${path} by selecting "${name}" in the footer`,
      {
        tag: '@acceptance',
        annotation: squash({ weight: 'medium', status: 'approved', nature: 'functional', type: 'regression' }),
      },
      async ({ page, footerSection }) => {
        await test.step('When a visitor opens Competitions', async () => {
          await gotoAppShell(page, '/competitions');
        });

        const quickLink = footerSection.quickLink(name);

        await test.step(`Then the footer offers "${name}" linking to ${path}`, async () => {
          await footerSection.expectVisible();
          await expect(quickLink).toHaveAttribute('href', path);
        });

        await test.step(`When the visitor selects "${name}"`, async () => {
          await quickLink.click();
        });

        await test.step(`Then ${path} opens`, async () => {
          await expect(page).toHaveURL(new RegExp(`${path}(?:[/?#]|$)`));
        });
      },
    );
  }

  test(
    'visitor should see a page from its start when opening it from the footer',
    {
      tag: ['@acceptance', '@competitions-on', '@merch-on'],
      annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
    },
    async ({ competitionsPage, storesPage, footerSection }) => {
      await test.step('Given a visitor has reached the footer of Competitions', async () => {
        await competitionsPage.goTo();
        // The page grows when the competitions arrive, so scroll only once they are listed.
        await competitionsPage.expectFeaturedOrder([SEEDED_FEATURED_COMPETITIONS[0].name]);
        await footerSection.scrollToEnd();
        await competitionsPage.expectMainHeadingOffScreen();
      });

      await test.step('When they select "Shop" in the footer', async () => {
        await footerSection.quickLink(SHOP_NAV_LINK.name).click();
      });

      await test.step("Then the shop's products are listed", async () => {
        await storesPage.expectMerchCardName(SEEDED_PRODUCT_HARP_RASHGUARD.name);
      });

      await test.step("And the Shop page's main heading is on screen", async () => {
        await storesPage.expectMainHeadingOnScreen();
      });
    },
  );
});
