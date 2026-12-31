import {
  checkoutSessionIdOf,
  getCheckoutSession,
  listStripeRefunds,
  newAccountIdentity,
  newLocalApiContext,
  payCheckoutSession,
  releaseCheckoutHold,
  signInLocalOrganiser,
  type StripeTestPayment,
} from '@api/support';
import {
  listAdminOrders,
  requestDispatch,
  requestRefund,
  type AdminOrder,
  type OrderStatus,
} from '@api/features/stores/orders-admin.service';
import { orderCheckoutSchema } from '@api/features/stores/orders.schemas';
import { startOrder } from '@api/features/stores/orders.service';
import { shopDeliverySchema } from '@api/features/stores/products.schemas';
import { getShopDelivery } from '@api/features/stores/products.service';
import { requireStripeTestKeys } from '@shared/config';
import type { PublishedProduct } from './published-product';

type PlaywrightApi = Parameters<typeof newLocalApiContext>[0];

const DEFAULT_SIZE = 'M';
const ADDRESS = {
  line1: '1 Main Street',
  town: 'Dublin',
  county: 'Leinster',
  postcode: 'D02 X285',
  country: 'IE',
} as const;

/** An order a guest started through the API for the test's own product, and what the guest gave. */
export type PlacedOrder = Readonly<{
  orderId: string;
  orderNumber: string;
  sessionId: string;
  size: string;
  quantity: number;
  /** What the guest was shown: the items plus the delivery fee. */
  totalCents: number;
  name: string;
  email: string;
  /** The delivery address on one line, as the organiser's list writes it. */
  address: string;
}>;

type OrderRef = Pick<PlacedOrder, 'orderId' | 'sessionId'>;

export type ShopOrders = {
  /** A guest starts a checkout for `quantity` of the test's product, in size M unless `size` is given, and leaves it unpaid. Its hold ends in teardown. */
  start: (quantity: number, size?: string) => Promise<PlacedOrder>;
  /** Stripe takes a real test payment for the order and tells the shop. The order is refunded in teardown. */
  pay: (order: OrderRef) => Promise<StripeTestPayment>;
  /** `start`, then `pay`. */
  startPaid: (quantity: number, size?: string) => Promise<PlacedOrder & Readonly<{ payment: StripeTestPayment }>>;
  /** The shopper leaves without paying: Stripe expires the session and tells the shop. */
  leaveUnpaid: (order: OrderRef) => Promise<void>;
  /** The organiser marks the paid order dispatched. */
  dispatch: (order: OrderRef) => Promise<void>;
  /** The organiser cancels the paid order with a full refund. */
  refund: (order: OrderRef) => Promise<void>;
  /** The page that tells the shopper where the payment stands: the path and query of the return address the shop gave Stripe. */
  returnAddress: (order: OrderRef) => Promise<string>;
  /** The newest orders in a status, as the organiser's list has them. */
  listed: (status: OrderStatus) => Promise<AdminOrder[]>;
  /** The refunds Stripe holds for a payment. */
  refundsAtStripe: (payment: StripeTestPayment) => ReturnType<typeof listStripeRefunds>;
};

/**
 * The `shopOrders` fixture body for `@stripe-paid` specs about orders. Every order is for the test's own product. In
 * teardown an unpaid order's hold is ended and a paid one is refunded, so nothing the test made is left holding stock,
 * waiting to be sent or counted as a sale.
 */
export async function useShopOrders(
  playwright: PlaywrightApi,
  product: PublishedProduct,
  use: (orders: ShopOrders) => Promise<void>,
): Promise<void> {
  const keys = requireStripeTestKeys();
  const api = await newLocalApiContext(playwright);
  const heldSessions: string[] = [];
  const paidOrders: string[] = [];

  const start = async (quantity: number, size = DEFAULT_SIZE): Promise<PlacedOrder> => {
    const { deliveryFeeCents } = await getShopDelivery(api, shopDeliverySchema);
    const { email, displayName: name } = newAccountIdentity();
    const started = await startOrder(
      api,
      orderCheckoutSchema,
      {
        lines: [{ productId: product.id, sizeId: size, quantity, unitPriceCents: product.priceCents }],
        email,
        address: { name, ...ADDRESS },
        deliveryCents: deliveryFeeCents,
        acceptTerms: true,
      },
      url => void heldSessions.push(checkoutSessionIdOf(url)),
    );
    return {
      orderId: started.orderId,
      orderNumber: started.orderNumber,
      sessionId: checkoutSessionIdOf(started.checkoutUrl),
      size,
      quantity,
      totalCents: product.priceCents * quantity + deliveryFeeCents,
      name,
      email,
      address: Object.values(ADDRESS).join(', '),
    };
  };

  const pay = async ({ orderId, sessionId }: OrderRef): Promise<StripeTestPayment> => {
    const payment = await payCheckoutSession(api, keys, sessionId);
    paidOrders.push(orderId);
    return payment;
  };

  try {
    const { authHeaders } = await signInLocalOrganiser(api);
    const refund = async (id: string): Promise<void> => {
      const response = await requestRefund(api, authHeaders, id, true);
      if (!response.ok()) throw new Error(`POST order refund → ${response.status()}\n${await response.text()}`);
    };
    try {
      await use({
        start,
        pay,
        startPaid: async (quantity, size) => {
          const order = await start(quantity, size);
          return { ...order, payment: await pay(order) };
        },
        leaveUnpaid: ({ sessionId }) => releaseCheckoutHold(api, keys, sessionId),
        dispatch: async ({ orderId }) => {
          const response = await requestDispatch(api, authHeaders, orderId);
          if (!response.ok()) throw new Error(`POST order dispatch → ${response.status()}\n${await response.text()}`);
        },
        refund: ({ orderId }) => refund(orderId),
        returnAddress: async ({ sessionId }) => {
          const { success_url: address } = await getCheckoutSession(keys, sessionId);
          if (!address) throw new Error('The Stripe session has no return address.');
          const { pathname, search } = new URL(address.replace('{CHECKOUT_SESSION_ID}', sessionId));
          return `${pathname}${search}`;
        },
        listed: status => listAdminOrders(api, authHeaders, status),
        refundsAtStripe: payment => listStripeRefunds(keys, payment),
      });
    } finally {
      // Asking again for an order the test already refunded changes nothing.
      for (const id of paidOrders) await refund(id);
      // The shop ignores an expired session for an order that was paid.
      for (const id of heldSessions) await releaseCheckoutHold(api, keys, id);
    }
  } finally {
    await api.dispose();
  }
}
