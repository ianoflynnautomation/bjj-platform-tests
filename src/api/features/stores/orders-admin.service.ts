import type { APIRequestContext, APIResponse } from '@playwright/test';
import { z } from 'zod';
import { API_ROUTES, expectSchema, readAllPages, resourcePath } from '@api/support';
import { salesDashboardSchema } from './orders.schemas';
import type { SalesDashboardDto } from './orders.types';

// The organiser's order routes (`/api/v1/order/admin`, bearer = the local organiser token). The order
// shape here is the fields a test reads from the app's `AdminOrderDto`, not the whole DTO.

export const ADMIN_ORDERS = `${API_ROUTES.order}/admin`;
export const SALES_DASHBOARD = `${ADMIN_ORDERS}/dashboard`;

type Headers = Readonly<Record<string, string>>;

/** An order's status on the wire (the app's `OrderStatus`). */
export const OrderStatus = {
  AWAITING_PAYMENT: 'AWAITING_PAYMENT',
  CONFIRMED: 'CONFIRMED',
  DISPATCHED: 'DISPATCHED',
  EXPIRED: 'EXPIRED',
  REFUNDED: 'REFUNDED',
} as const;
export type OrderStatus = (typeof OrderStatus)[keyof typeof OrderStatus];

const adminOrderSchema = z.looseObject({
  id: z.string(),
  number: z.string(),
  status: z.enum(OrderStatus),
  totalCents: z.number().int(),
  currency: z.string(),
  /** Absent or null until the order is paid. */
  paidAt: z.string().nullish(),
  refund: z.looseObject({ amountCents: z.number().int(), completedAt: z.string().nullish() }).nullish(),
});
export type AdminOrder = z.infer<typeof adminOrderSchema>;

const adminOrdersPageSchema = z.looseObject({
  data: z.array(adminOrderSchema),
  pagination: z.looseObject({ hasNextPage: z.boolean() }),
});

const FULL_PAGE_SIZE = 100;

/** `GET /order/admin?status=`: the newest page of orders in this status. */
export async function listAdminOrders(
  request: APIRequestContext,
  headers: Headers,
  status: OrderStatus,
): Promise<AdminOrder[]> {
  const response = await request.get(ADMIN_ORDERS, { headers, params: { status } });
  if (!response.ok()) throw new Error(`GET order admin → ${response.status()}\n${await response.text()}`);
  return expectSchema(adminOrdersPageSchema, await response.json()).data;
}

/** `POST /order/admin/{id}/dispatch`. The caller asserts on the answer. */
export function requestDispatch(request: APIRequestContext, headers: Headers, id: string): Promise<APIResponse> {
  return request.post(`${resourcePath(ADMIN_ORDERS, id)}/dispatch`, { headers, data: {} });
}

/** `POST /order/admin/{id}/refund`. `confirmDispatched` is needed once the goods have left. The caller asserts on the answer. */
export function requestRefund(
  request: APIRequestContext,
  headers: Headers,
  id: string,
  confirmDispatched: boolean,
): Promise<APIResponse> {
  return request.post(`${resourcePath(ADMIN_ORDERS, id)}/refund`, { headers, data: { confirmDispatched } });
}

/** Every order in the organiser's list, each once: an order started meanwhile can push a row onto the next page. */
export async function listEveryAdminOrder(request: APIRequestContext, headers: Headers): Promise<AdminOrder[]> {
  const rows = await readAllPages(async page => {
    const response = await request.get(ADMIN_ORDERS, { headers, params: { page, pageSize: FULL_PAGE_SIZE } });
    if (!response.ok()) throw new Error(`GET order admin → ${response.status()}\n${await response.text()}`);
    return expectSchema(adminOrdersPageSchema, await response.json());
  });
  return [...new Map(rows.map(order => [order.id, order])).values()];
}

/** `GET /order/admin/dashboard?period=TODAY`: today's sales and the stock left. */
export async function getSalesToday(request: APIRequestContext, headers: Headers): Promise<SalesDashboardDto> {
  const response = await request.get(SALES_DASHBOARD, { headers, params: { period: 'TODAY' } });
  if (!response.ok()) throw new Error(`GET sales dashboard → ${response.status()}\n${await response.text()}`);
  return expectSchema(salesDashboardSchema, await response.json());
}
