/** `POST /order` answer (the app's `OrderCheckoutDto`): the stock is held; the shopper goes to `checkoutUrl`. */
export type OrderCheckoutDto = Readonly<{
  orderId: string;
  orderNumber: string;
  checkoutUrl: string;
  holdExpiresAt: string;
  totalCents: number;
}>;

export type DeliveryAddress = Readonly<{
  name: string;
  line1: string;
  town: string;
  county: string;
  postcode?: string;
  country: string;
}>;

/** The body of `POST /order` (the app's `CreateOrderCommand`); the price and fee are the ones the shopper was shown. */
export type NewOrder = Readonly<{
  lines: readonly Readonly<{ productId: string; sizeId: string; quantity: number; unitPriceCents: number }>[];
  email: string;
  address: DeliveryAddress;
  deliveryCents: number;
  acceptTerms: true;
}>;
