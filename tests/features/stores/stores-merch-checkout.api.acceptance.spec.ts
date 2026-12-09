// spec: specs/features/shop.md
// seed: tests/agents/seed.spec.ts
import { faker } from '@faker-js/faker';
import { orderCheckoutSchema } from '@api/features/stores/orders.schemas';
import { startOrder } from '@api/features/stores/orders.service';
import { shopDeliverySchema } from '@api/features/stores/products.schemas';
import { getShopDelivery } from '@api/features/stores/products.service';
import { checkoutSessionIdOf, getCheckoutSession } from '@api/support';
import { requireStripeTestKeys } from '@shared/config';
import { squash } from '@squash/annotations';
import { test, expect } from './fixtures.api';
import { merchSwitchedOnGiven } from './merch-switched-on';

const QUANTITY = 2;
const SIZE = 'M';
const ORDER_NUMBER = /^BJE-\d{8}-[A-Z0-9]{6}$/;

test.describe('Merch checkout API acceptance', { tag: ['@stores', '@api', '@merch-on', '@squash'] }, () => {
  const merchSwitchedOn = merchSwitchedOnGiven();

  test.describe('without signing in', () => {
    test.use({ requestAuth: 'none' });

    test(
      'client should start a guest checkout and receive a Stripe payment for the items plus delivery',
      {
        tag: ['@acceptance', '@local-sign-in', '@stripe-paid'],
        annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ request, publishedProduct, holdUntilTeardown }) => {
        await test.step('Given the organiser has published a product with stock in size M (setup)', () => {
          merchSwitchedOn();
        });

        const delivery = await getShopDelivery(request, shopDeliverySchema);
        const address = {
          name: 'PW Buyer',
          line1: '1 Main Street',
          town: 'Dublin',
          county: 'Dublin',
          postcode: 'D02 X285',
          country: 'IE',
        } as const;

        const order =
          await test.step('When a client with no token starts a checkout for two of size M to an Irish address', async () => {
            return startOrder(
              request,
              orderCheckoutSchema,
              {
                lines: [
                  {
                    productId: publishedProduct.id,
                    sizeId: SIZE,
                    quantity: QUANTITY,
                    unitPriceCents: publishedProduct.priceCents,
                  },
                ],
                email: `pw-${faker.string.alphanumeric({ length: 10, casing: 'lower' })}@example.ie`,
                address,
                deliveryCents: delivery.deliveryFeeCents,
                acceptTerms: true,
              },
              holdUntilTeardown,
            );
          });

        await test.step('Then an order number and a Stripe payment page address are returned', () => {
          expect(order.orderNumber).toMatch(ORDER_NUMBER);
          expect(new URL(order.checkoutUrl).origin).toBe('https://checkout.stripe.com');
        });

        const expectedTotal = publishedProduct.priceCents * QUANTITY + delivery.deliveryFeeCents;
        const session = await getCheckoutSession(requireStripeTestKeys(), checkoutSessionIdOf(order.checkoutUrl));

        await test.step("And Stripe's session is for the items total plus the delivery fee", () => {
          expect(session.amount_total).toBe(expectedTotal);
          expect(order.totalCents).toBe(expectedTotal);
          expect(session.currency).toBe('eur');
        });

        await test.step('And the product shows two fewer of size M available', async () => {
          expect(await publishedProduct.availableIn(SIZE)).toBe((publishedProduct.stock[SIZE] ?? 0) - QUANTITY);
        });
      },
    );
  });
});
