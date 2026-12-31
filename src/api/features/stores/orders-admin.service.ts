import type { APIRequestContext, APIResponse } from '@playwright/test';
import { z } from 'zod';
import { API_ROUTES, expectSchema, resourcePath } from '@api/support';

// The organiser's order routes (`/api/v1/order/admin`, bearer = the local organiser token). They are not in the published
// OpenAPI contract; the shapes here are the fields a test reads from the app's `AdminOrderDto`, not the whole DTO.

export const ADMIN_ORDERS = `${API_ROUTES.order}/admin`;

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
});
export type AdminOrder = z.infer<typeof adminOrderSchema>;

const adminOrdersPageSchema = z.looseObject({ data: z.array(adminOrderSchema) });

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
