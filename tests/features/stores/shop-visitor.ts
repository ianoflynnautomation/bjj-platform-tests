import type { Browser } from '@playwright/test';
import { stubFeatureFlags, type FeatureFlagOverrides } from '@ui/fixtures/feature-flags.fixture';
import { ProductPage } from '@ui/pages/stores/product.page';
import { StoresPage } from '@ui/pages/stores/stores.page';

/** What a visitor sees of the shop while the organiser works in the test's own browser. */
export type ShopVisitor = Readonly<{ storesPage: StoresPage; productPage: ProductPage }>;

/** Opens a second, signed-out browser on the shop. */
export async function useShopVisitor(
  browser: Browser,
  flags: FeatureFlagOverrides,
  use: (visitor: ShopVisitor) => Promise<void>,
): Promise<void> {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  try {
    const page = await context.newPage();
    await stubFeatureFlags(page, flags);
    await use({ storesPage: new StoresPage(page), productPage: new ProductPage(page) });
  } finally {
    await context.close();
  }
}
