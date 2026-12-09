import type { APIRequestContext } from '@playwright/test';
import type { ZodType } from 'zod';
import { API_ROUTES, expectSchema } from '@api/support';
import type { NewOrder, OrderCheckoutDto } from './orders.types';

/**
 * `POST /order`: starts a guest checkout and holds the stock. A refusal fails with the status and body.
 * `onCheckoutUrl` receives the raw answer's payment page address before the body is validated, so a caller can register
 * the hold for release even when the schema check then fails.
 */
export async function startOrder(
  request: APIRequestContext,
  schema: ZodType<OrderCheckoutDto>,
  order: NewOrder,
  onCheckoutUrl?: (checkoutUrl: string) => void,
): Promise<OrderCheckoutDto> {
  const response = await request.post(API_ROUTES.order, { data: order });
  if (!response.ok()) throw new Error(`POST order → ${response.status()}\n${await response.text()}`);
  const raw: unknown = await response.json();
  const checkoutUrl = (raw as { checkoutUrl?: unknown } | null)?.checkoutUrl;
  if (typeof checkoutUrl === 'string') onCheckoutUrl?.(checkoutUrl);
  return expectSchema(schema, raw);
}
