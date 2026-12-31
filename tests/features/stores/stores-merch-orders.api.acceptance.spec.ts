// spec: specs/features/shop.md
// seed: tests/agents/seed.spec.ts
import { ADMIN_ORDERS, OrderStatus, requestDispatch, requestRefund } from '@api/features/stores/orders-admin.service';
import { expectProblem, ProblemType, signInLocalOrganiser } from '@api/support';
import { squash } from '@squash/annotations';
import { test, expect } from './fixtures.api';
import { merchSwitchedOnGiven } from './merch-switched-on';

const UNPAID_ORDER_ACTIONS = [
  { action: 'dispatch', ask: requestDispatch, type: ProblemType.OrderNotConfirmed },
  {
    action: 'refund',
    ask: (...[request, headers, id]: Parameters<typeof requestDispatch>) => requestRefund(request, headers, id, false),
    type: ProblemType.OrderNotRefundable,
  },
] as const;

const ORDERS_ADMIN_ACTIONS = [
  { action: 'the orders list', method: 'GET', path: ADMIN_ORDERS },
  { action: 'the orders export', method: 'GET', path: `${ADMIN_ORDERS}?format=csv` },
  { action: 'the shop settings', method: 'GET', path: `${ADMIN_ORDERS}/settings` },
  // The version is stale on any stack whose fee was ever set, and the fee is the free one, so a bypass changes little.
  {
    action: 'changing the delivery fee',
    method: 'PUT',
    path: `${ADMIN_ORDERS}/settings`,
    data: { deliveryFeeCents: 0, version: 0 },
  },
] as const;

test.describe('Merch orders API acceptance', { tag: ['@stores', '@api', '@merch-on', '@squash'] }, () => {
  const merchSwitchedOn = merchSwitchedOnGiven();

  test.use({ requestAuth: 'none' });

  for (const { action, ask, type } of UNPAID_ORDER_ACTIONS) {
    test(
      `client should be refused dispatching or refunding an order that was never paid ${action}`,
      {
        tag: ['@acceptance', '@local-sign-in', '@stripe-paid'],
        annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ request, shopOrders }) => {
        const order = await test.step('Given a visitor has started a checkout and left it unpaid (setup)', () => {
          merchSwitchedOn();
          return shopOrders.start(1);
        });

        const response = await test.step(`When the organiser asks to ${action} it`, async () => {
          const { authHeaders } = await signInLocalOrganiser(request);
          return ask(request, authHeaders, order.orderId);
        });

        await test.step('Then the response is a conflict problem document of the matching type', async () => {
          await expectProblem(response, 409, type);
        });

        await test.step('And the order is still waiting for payment', async () => {
          const waiting = await shopOrders.listed(OrderStatus.AWAITING_PAYMENT);
          expect(waiting.map(({ number }) => number)).toContain(order.orderNumber);
        });
      },
    );
  }

  for (const { action, method, path, ...rest } of ORDERS_ADMIN_ACTIONS) {
    test(
      `client should be refused ${action} in the orders admin without signing in`,
      {
        tag: '@acceptance',
        annotation: squash({ weight: 'high', status: 'work in progress', nature: 'security', type: 'regression' }),
      },
      async ({ request, extraHTTPHeaders }) => {
        await test.step('Given the merch shop is switched on', () => {
          merchSwitchedOn();
          expect(Object.keys(extraHTTPHeaders ?? {}).map(name => name.toLowerCase())).not.toContain('authorization');
        });

        const response = await test.step(`When a client asks for ${action} without a token`, () =>
          request.fetch(path, { method, ...rest }));

        await test.step('Then the response is an unauthorised problem document', async () => {
          await expectProblem(response, 401, ProblemType.Unauthorized);
        });
      },
    );
  }
});
