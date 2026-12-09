import { z, type ZodType } from 'zod';
import type { OrderCheckoutDto } from './orders.types';

// `POST /order` is not in the published OpenAPI contract, so there is no generated schema to reuse. This mirrors the
// app's `OrderCheckoutDto`.
export const orderCheckoutSchema: ZodType<OrderCheckoutDto> = z.object({
  orderId: z.string(),
  orderNumber: z.string(),
  checkoutUrl: z.url(),
  holdExpiresAt: z.string(),
  totalCents: z.number().int(),
});
