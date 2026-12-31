import { useProductToAdd, withDraftProduct, type DraftProduct } from './draft-product';
import { mockNoProducts, mockProductsServerError } from './mocks';
import { DEFAULT_SIZES, withPublishedProduct, type PublishedProduct, type SizeStock } from './published-product';
import { useShopOrders, type ShopOrders } from './shop-orders';
import { useShopPayment, type ShopPayment } from './shop-payment';
import { useShopVisitor, type ShopVisitor } from './shop-visitor';
import { BasketPage } from '@ui/pages/stores/basket.page';
import { CheckoutCompletePage } from '@ui/pages/stores/checkout-complete.page';
import { CheckoutPage } from '@ui/pages/stores/checkout.page';
import { ProductAdminPage } from '@ui/pages/stores/product-admin.page';
import { ProductPage } from '@ui/pages/stores/product.page';
import { ShopAdminPage } from '@ui/pages/stores/shop-admin.page';
import { StoresPage } from '@ui/pages/stores/stores.page';
import type { ProductToAdd } from '@ui/pages/stores/stores.types';
import { test as core } from '@ui/fixtures';
import { ALL_FEATURES_ENABLED } from '@ui/fixtures/feature-flags.fixture';
import { mockFixture } from '@ui/fixtures/mock-fixture';
import { pageFixture } from '@ui/fixtures/page-fixture';

export type StoresUiFixtures = {
  storesPage: StoresPage;
  shopAdminPage: ShopAdminPage;
  productAdminPage: ProductAdminPage;
  productPage: ProductPage;
  basketPage: BasketPage;
  checkoutPage: CheckoutPage;
  checkoutCompletePage: CheckoutCompletePage;
  /**
   * A product the test creates and publishes as the organiser (`@local-sign-in`), hidden again afterwards. The browser
   * stays a visitor: the organiser signs in through the API only.
   */
  publishedProduct: PublishedProduct;
  /** The sizes and stock of `publishedProduct`. */
  productStock: SizeStock;
  /**
   * For `@stripe-paid` specs: stops every navigation to Stripe's payment page, records the orders the page starts, and
   * expires each one at Stripe in teardown so no unpaid order keeps holding stock. Needs the Stripe test keys.
   */
  shopPayment: ShopPayment;
  /** For `@stripe-paid` specs: orders for `publishedProduct` that the test starts, pays and sends, undone in teardown. */
  shopOrders: ShopOrders;
  /** A draft with one photo that the test creates as the organiser, deleted or hidden again afterwards. */
  draftProduct: DraftProduct;
  /** Details for a product the organiser adds on the page; what the page saved is taken away afterwards. */
  productToAdd: ProductToAdd;
  /** A signed-out visitor's shop in a second browser, for tests whose own browser is the organiser's. */
  visitor: ShopVisitor;
  mockProductsServerError: () => Promise<void>;
  /** The catalogue answers with an empty page: nothing is on sale. */
  mockNoProducts: () => Promise<void>;
};

export const test = core.extend<StoresUiFixtures>({
  storesPage: pageFixture(StoresPage),
  shopAdminPage: pageFixture(ShopAdminPage),
  productAdminPage: pageFixture(ProductAdminPage),
  productPage: pageFixture(ProductPage),
  basketPage: pageFixture(BasketPage),
  checkoutPage: pageFixture(CheckoutPage),
  checkoutCompletePage: pageFixture(CheckoutCompletePage),
  productStock: [DEFAULT_SIZES, { option: true }],
  publishedProduct: ({ playwright, productStock }, use) =>
    withPublishedProduct(playwright, use, undefined, productStock),
  shopPayment: ({ page, playwright }, use) => useShopPayment(page, playwright, use),
  shopOrders: ({ playwright, publishedProduct }, use) => useShopOrders(playwright, publishedProduct, use),
  draftProduct: ({ playwright }, use) => withDraftProduct(playwright, use),
  productToAdd: ({ playwright }, use) => useProductToAdd(playwright, use),
  visitor: ({ browser, featureFlagOverrides }, use) => useShopVisitor(browser, featureFlagOverrides, use),
  mockProductsServerError: mockFixture(mockProductsServerError),
  mockNoProducts: mockFixture(mockNoProducts),
});

/**
 * Option values every stores spec runs with — each of them calls
 * `test.use(storesTestConfig)`. Intentionally empty: the defaults suit stores today.
 * Put anything the whole feature needs here (`viewport`, `colorScheme`,
 * `featureFlagOverrides`, `timezoneId`, …) and every stores spec picks it up
 * without being edited. The type is derived from this feature's own `test`, so
 * it accepts the core options plus any option this file later declares.
 */
export const storesTestConfig: Parameters<typeof test.use>[0] = {};

/**
 * Option values for `@merch-on` UI specs, used instead of `storesTestConfig`. `Merch` is pinned on so the merch section
 * and product pages render; pair it with `merchSwitchedOnGiven` from `./merch-switched-on-ui`, because the API must
 * also serve the catalogue.
 */
export const merchTestConfig: Parameters<typeof test.use>[0] = {
  ...storesTestConfig,
  featureFlagOverrides: { ...ALL_FEATURES_ENABLED, Merch: true },
};

export { expect } from '@ui/fixtures';
