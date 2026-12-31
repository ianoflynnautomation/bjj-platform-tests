import { releaseCheckoutHold, checkoutSessionIdOf, newLocalApiContext } from '@api/support';
import { test as base } from '@api/fixtures';
import { requireStripeTestKeys } from '@shared/config';
import { useShopOrders, type ShopOrders } from './shop-orders';
import { withPublishedProduct, type PublishedProduct } from './published-product';

export type StoresApiFixtures = {
  /** A product the test creates and publishes as the organiser, hidden again afterwards. */
  publishedProduct: PublishedProduct;
  /**
   * For `@stripe-paid` specs: call it with each started order's payment page address. In teardown every one is expired
   * at Stripe and its signed expired event sent, so no unpaid order keeps holding stock or an unpaid slot.
   */
  holdUntilTeardown: (checkoutUrl: string) => void;
  /** For `@stripe-paid` specs: orders for `publishedProduct` that the test starts, pays and sends, undone in teardown. */
  shopOrders: ShopOrders;
};

export const test = base.extend<StoresApiFixtures>({
  publishedProduct: ({ playwright }, use) => withPublishedProduct(playwright, use),
  shopOrders: ({ playwright, publishedProduct }, use) => useShopOrders(playwright, publishedProduct, use),
  holdUntilTeardown: async ({ playwright }, use) => {
    const keys = requireStripeTestKeys();
    const sessionIds: string[] = [];
    try {
      await use(checkoutUrl => void sessionIds.push(checkoutSessionIdOf(checkoutUrl)));
    } finally {
      const api = await newLocalApiContext(playwright);
      try {
        for (const id of sessionIds) await releaseCheckoutHold(api, keys, id);
      } finally {
        await api.dispose();
      }
    }
  },
});

export { expect } from '@api/fixtures';
