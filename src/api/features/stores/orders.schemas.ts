import { z, type ZodType } from 'zod';
import { openApiSchema } from '@api/support';
import { zDashboardDto } from '@api/generated/zod.gen';
import type { OrderCheckoutDto, SalesDashboardDto } from './orders.types';

export const salesDashboardSchema = openApiSchema<SalesDashboardDto>(zDashboardDto);

// `POST /order` is not in the published OpenAPI contract, so there is no generated schema to reuse. This mirrors the
// app's `OrderCheckoutDto`.
export const orderCheckoutSchema: ZodType<OrderCheckoutDto> = z.object({
  orderId: z.string(),
  orderNumber: z.string(),
  checkoutUrl: z.url(),
  holdExpiresAt: z.string(),
  totalCents: z.number().int(),
});
