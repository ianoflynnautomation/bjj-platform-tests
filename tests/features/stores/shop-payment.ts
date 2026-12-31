import type { Page } from '@playwright/test';
import { z } from 'zod';
import { checkoutSessionIdOf, newLocalApiContext, releaseCheckoutHold } from '@api/support';
import { requireStripeTestKeys } from '@shared/config';
import { orderCheckoutSchema } from '@api/features/stores/orders.schemas';
import { ORDER_SUBMIT_ROUTE } from '@ui/fixtures/local-sign-in.fixture';

type PlaywrightApi = Parameters<typeof newLocalApiContext>[0];

const startedOrderSchema = z.looseObject({ orderId: z.string(), orderNumber: z.string(), checkoutUrl: z.string() });

const STRIPE_CHECKOUT_ORIGIN = 'https://checkout.stripe.com';

/** An order the page started (`POST /api/v1/order`) and left unpaid. */
export type StartedOrder = Readonly<{ orderId: string; orderNumber: string; checkoutUrl: string; sessionId: string }>;

export type ShopPayment = {
  /**
   * Starts waiting for the page's next navigation to Stripe's payment page and resolves with its address. Call it before
   * the action that leaves for Stripe. The navigation is stopped: Stripe's page never loads.
   */
  nextStripeAddress: () => Promise<string>;
  /** The order this test's page started most recently. Every started order is expired at Stripe in teardown. */
  lastStartedOrder: () => StartedOrder;
  /** How many times the page tried to leave for Stripe's payment page. */
  stripeNavigations: () => number;
};

/**
 * The `shopPayment` fixture body for `@stripe-paid` shop specs. Stops every navigation to `checkout.stripe.com` (Stripe's
 * bot protection blocks automated tests there; a 204 answer keeps the tab on its page), records the orders the page starts, and in teardown ends each order's
 * hold: it expires the Stripe session and sends the signed `checkout.session.expired` event, so no unpaid order keeps
 * holding stock or one of the three unpaid slots per email and per address. Reads the Stripe keys through the suite's
 * config and never prints them.
 */
export async function useShopPayment(
  page: Page,
  playwright: PlaywrightApi,
  use: (payment: ShopPayment) => Promise<void>,
): Promise<void> {
  const keys = requireStripeTestKeys();
  const started: StartedOrder[] = [];
  let stripeNavigations = 0;
  let badOrderAnswer: string | undefined;

  // A navigation answered 204 No Content leaves the tab on the page it was on, so the basket's note can still be read.
  // (An abort would replace the page with an error page, and a stub page would replace the basket.)
  await page.route(`${STRIPE_CHECKOUT_ORIGIN}/**`, route => {
    stripeNavigations += 1;
    return route.fulfill({ status: 204 });
  });

  // Read the order's answer on its way to the page: once the page navigates away its body can no longer be read.
  await page.route(ORDER_SUBMIT_ROUTE, async route => {
    if (route.request().method() !== 'POST') return route.fallback();
    const response = await route.fetch();
    if (response.ok()) {
      // Record the session from the raw answer first, so a schema failure still releases the hold in teardown.
      const raw = startedOrderSchema.safeParse(await response.json().catch(() => undefined));
      if (raw.success) {
        try {
          const { orderId, orderNumber, checkoutUrl } = raw.data;
          started.push({ orderId, orderNumber, checkoutUrl, sessionId: checkoutSessionIdOf(checkoutUrl) });
        } catch (error) {
          badOrderAnswer ??= error instanceof Error ? error.message : 'The order answer has no Stripe session.';
        }
        const checked = orderCheckoutSchema.safeParse(raw.data);
        if (!checked.success) badOrderAnswer ??= 'The order answer does not match the order schema.';
      } else {
        badOrderAnswer ??= 'The order answer has no orderId, orderNumber and checkoutUrl.';
      }
    }
    // Always answer the page, so a bad answer fails the test with a clear error and not a timeout.
    return route.fulfill({ response });
  });

  try {
    await use({
      stripeNavigations: () => stripeNavigations,
      nextStripeAddress: async () =>
        (await page.waitForRequest(request => request.url().startsWith(`${STRIPE_CHECKOUT_ORIGIN}/`))).url(),
      lastStartedOrder: () => {
        const last = started.at(-1);
        if (last === undefined) throw new Error('The page has not started an order.');
        return last;
      },
    });
    if (badOrderAnswer !== undefined) throw new Error(badOrderAnswer);
  } finally {
    const api = await newLocalApiContext(playwright);
    try {
      for (const order of started) await releaseCheckoutHold(api, keys, order.sessionId);
    } finally {
      await api.dispose();
    }
  }
}
