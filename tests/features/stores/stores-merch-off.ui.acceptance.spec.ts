// spec: specs/features/shop.md
// seed: tests/agents/seed.spec.ts
import { test } from './fixtures';
import { SEEDED_PRODUCT_HARP_RASHGUARD } from './seeded';
import { ALL_FEATURES_ENABLED } from '@ui/fixtures/feature-flags.fixture';
import { squash } from '@squash/annotations';

// `#6026`: the browser pins merch off, so these need no API flag. The app's `MerchFeatureOffIT` owns the API half.
test.use({ featureFlagOverrides: { ...ALL_FEATURES_ENABLED, Merch: false } });

const givenSwitchedOff = (): void => {
  test.info().annotations.push({ type: 'flags', description: 'Merch pinned off in the browser' });
};

test.describe('Stores UI acceptance: merch switched off', { tag: ['@stores', '@ui', '@desktop', '@squash'] }, () => {
  test(
    'visitor should not see a product while merch is switched off',
    {
      tag: ['@acceptance'],
      annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
    },
    async ({ productPage }) => {
      await test.step('Given the merch shop is switched off', givenSwitchedOff);

      await test.step("When a visitor opens the seeded rashguard's product address", async () => {
        await productPage.goToWhileShopIsOff(SEEDED_PRODUCT_HARP_RASHGUARD.slug);
      });

      await test.step('Then the product address does not show the product', async () => {
        await productPage.expectNotShown(SEEDED_PRODUCT_HARP_RASHGUARD.name);
      });
    },
  );

  test(
    'visitor should see no basket while merch is switched off',
    {
      tag: ['@acceptance'],
      annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
    },
    async ({ storesPage, basketPage }) => {
      await test.step('Given the merch shop is switched off', givenSwitchedOff);

      await test.step('When a visitor opens Shop', async () => {
        await storesPage.goToWhileShopIsOff();
      });

      await test.step('And opens the basket address directly', async () => {
        await basketPage.goToWhileShopIsOff();
      });

      await test.step('Then the navigation shows no basket', async () => {
        await basketPage.expectNoBasketInNavigation();
      });

      await test.step('And the basket address does not show a basket', async () => {
        await basketPage.expectNoBasket();
      });
    },
  );

  test(
    'visitor should not reach the shop admin while merch is switched off',
    {
      tag: ['@acceptance'],
      annotation: squash({ weight: 'high', status: 'work in progress', nature: 'security', type: 'regression' }),
    },
    async ({ shopAdminPage }) => {
      await test.step('Given the merch shop is switched off', givenSwitchedOff);

      await test.step('When a visitor opens the shop admin address directly', async () => {
        await shopAdminPage.goToWhileShopIsOff();
      });

      await test.step('Then no shop admin screen is shown', async () => {
        await shopAdminPage.expectNoAdminScreen();
      });

      await test.step('And no sign-in is asked for', async () => {
        await shopAdminPage.expectNoSignInPrompt();
      });
    },
  );
});
