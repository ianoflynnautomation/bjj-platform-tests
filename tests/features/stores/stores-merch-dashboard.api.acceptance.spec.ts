// spec: specs/features/shop.md
// seed: tests/agents/seed.spec.ts
import type { APIRequestContext } from '@playwright/test';
import {
  getSalesToday,
  listEveryAdminOrder,
  SALES_DASHBOARD,
  type AdminOrder,
} from '@api/features/stores/orders-admin.service';
import type { SalesTotalsDto } from '@api/features/stores/orders.types';
import { expectProblem, ProblemType, signInLocalOrganiser } from '@api/support';
import { squash } from '@squash/annotations';
import { test, expect } from './fixtures.api';
import { irishDateOf, irishToday } from './irish-date';
import { merchSwitchedOnGiven } from './merch-switched-on';

const EUR = 'EUR';
const MAX_READS = 3;

const INVALID_PERIODS = [
  { case: 'no dates', params: { period: 'CUSTOM' } },
  { case: 'only a from date', params: { period: 'CUSTOM', from: '2026-05-01' } },
  { case: 'from after to', params: { period: 'CUSTOM', from: '2026-05-02', to: '2026-05-01' } },
  { case: 'an unknown period', params: { period: 'FOREVER' } },
] as const;

type Headers = Readonly<Record<string, string>>;

const sum = (cents: readonly number[]): number => cents.reduce((total, amount) => total + amount, 0);

const euroTotals = async (request: APIRequestContext, headers: Headers): Promise<SalesTotalsDto | undefined> =>
  (await getSalesToday(request, headers)).byCurrency.find(({ currency }) => currency === EUR);

/**
 * Today's euro totals, and the orders list read while they stood still. Another test may pay or refund an order between
 * the two reads, so the dashboard is read on both sides of the list and all are read again if it moved. The totals and
 * the list are never compared here.
 */
async function readTotalsWithOrders(
  request: APIRequestContext,
  headers: Headers,
): Promise<Readonly<{ totals: SalesTotalsDto | undefined; orders: AdminOrder[] }>> {
  for (let read = 1; read <= MAX_READS; read += 1) {
    const before = await euroTotals(request, headers);
    const orders = await listEveryAdminOrder(request, headers);
    const totals = await euroTotals(request, headers);
    if (JSON.stringify(before) === JSON.stringify(totals)) return { totals, orders };
  }
  throw new Error(`Orders kept being paid or refunded while the list was read, ${MAX_READS} times in a row.`);
}

test.describe('Merch sales dashboard API acceptance', { tag: ['@stores', '@api', '@merch-on', '@squash'] }, () => {
  const merchSwitchedOn = merchSwitchedOnGiven();

  test.use({ requestAuth: 'none' });

  test(
    'client should receive dashboard totals that match the orders list for the same day',
    {
      tag: ['@acceptance', '@local-sign-in', '@stripe-paid'],
      annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
    },
    async ({ request, shopOrders }) => {
      await test.step('Given the merch shop is switched on (setup)', () => {
        merchSwitchedOn();
      });

      await test.step('And one order has been paid today and another paid and refunded', async () => {
        await shopOrders.startPaid(1);
        await shopOrders.refund(await shopOrders.startPaid(2));
      });

      const { authHeaders } = await signInLocalOrganiser(request);

      const { totals, orders } =
        await test.step("When a client signed in as the organiser asks for today's dashboard and reads every page of the orders list", () =>
          readTotalsWithOrders(request, authHeaders));

      const today = irishToday();
      const inEuro = orders.filter(({ currency }) => currency === EUR);
      const paid = inEuro.filter(({ paidAt }) => paidAt && irishDateOf(paidAt) === today);
      const taken = sum(paid.map(({ totalCents }) => totalCents));
      const refunded = sum(
        inEuro.flatMap(({ refund }) =>
          refund?.completedAt && irishDateOf(refund.completedAt) === today ? [refund.amountCents] : [],
        ),
      );

      await test.step("Then the dashboard's orders equal the count of orders paid today", () => {
        expect(paid.length).toBeGreaterThanOrEqual(2);
        expect(totals?.orders).toBe(paid.length);
      });

      await test.step('And its money taken equals their totals, its refunded the amounts of refunds completed today, and its net the one less the other', () => {
        expect(refunded).toBeGreaterThan(0);
        expect(totals).toMatchObject({ takenCents: taken, refundedCents: refunded, netCents: taken - refunded });
      });
    },
  );

  for (const { case: name, params } of INVALID_PERIODS) {
    test(
      `client should get a validation error for a custom period ${name}`,
      {
        tag: ['@acceptance', '@local-sign-in'],
        annotation: squash({ weight: 'low', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ request }) => {
        await test.step('Given the merch shop is switched on (setup)', () => {
          merchSwitchedOn();
        });

        const response =
          await test.step(`When a client signed in as the organiser asks for the dashboard with ${name}`, async () => {
            const { authHeaders } = await signInLocalOrganiser(request);
            return request.get(SALES_DASHBOARD, { headers: authHeaders, params });
          });

        await test.step('Then the response is a bad-request problem document', async () => {
          await expectProblem(response, 400, ProblemType.BadRequest);
        });
      },
    );
  }

  test(
    'client should be refused the sales dashboard without signing in',
    {
      tag: '@acceptance',
      annotation: squash({ weight: 'high', status: 'work in progress', nature: 'security', type: 'regression' }),
    },
    async ({ request, extraHTTPHeaders }) => {
      await test.step('Given the merch shop is switched on', () => {
        merchSwitchedOn();
        expect(Object.keys(extraHTTPHeaders ?? {}).map(name => name.toLowerCase())).not.toContain('authorization');
      });

      const response = await test.step("When a client asks for today's dashboard without a token", () =>
        request.get(SALES_DASHBOARD, { params: { period: 'TODAY' } }));

      await test.step('Then the response is an unauthorised problem document', async () => {
        await expectProblem(response, 401, ProblemType.Unauthorized);
      });
    },
  );
});
