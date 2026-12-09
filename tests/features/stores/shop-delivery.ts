import { newLocalApiContext } from '@api/support';
import { getShopDelivery } from '@api/features/stores/products.service';
import { shopDeliverySchema } from '@api/features/stores/products.schemas';

type PlaywrightApi = Parameters<typeof newLocalApiContext>[0];

/** The delivery fee in cents as the API reports it (`GET /api/v1/order/delivery`), the oracle for what checkout shows. */
export async function fetchDeliveryFeeCents(playwright: PlaywrightApi): Promise<number> {
  const api = await newLocalApiContext(playwright);
  try {
    return (await getShopDelivery(api, shopDeliverySchema)).deliveryFeeCents;
  } finally {
    await api.dispose();
  }
}

/** Cents the way the shop writes a price: 4500 is `€45.00`. */
export const eurosFromCents = (cents: number): string => `€${(cents / 100).toFixed(2)}`;
