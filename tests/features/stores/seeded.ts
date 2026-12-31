import type { ProductKind } from '@api/features/stores/products.types';

type SeededProduct = Readonly<{ slug: string; name: string; kind: ProductKind; priceCents: number; currency: string }>;

/** The merch catalogue seed, in catalogue order (kind: rashguard, shorts, t-shirt). The environment may hold more products. */
export const SEEDED_PRODUCT_HARP_RASHGUARD: SeededProduct = {
  slug: 'harp-rashguard',
  name: 'Harp Rashguard',
  kind: 'RASHGUARD',
  priceCents: 4500,
  currency: 'EUR',
};
export const SEEDED_PRODUCT_COMPETITION_SHORTS: SeededProduct = {
  slug: 'competition-shorts',
  name: 'Competition Shorts',
  kind: 'SHORTS',
  priceCents: 3500,
  currency: 'EUR',
};
export const SEEDED_PRODUCT_LOGO_T_SHIRT: SeededProduct = {
  slug: 'logo-t-shirt',
  name: 'Logo T-Shirt',
  kind: 'T_SHIRT',
  priceCents: 2500,
  currency: 'EUR',
};

/** Seeded hidden (off sale): its address answers "Product not found" and it is not on Shop. */
export const SEEDED_PRODUCT_ARCHIVED_RASHGUARD = { slug: 'archived-rashguard', name: 'Archived Rashguard' } as const;

/** Seeded draft (not published, no photo): XS and S at 5 each. */
export const SEEDED_PRODUCT_WOMENS_HARP_RASHGUARD = {
  slug: 'womens-harp-rashguard',
  name: "Women's Harp Rashguard",
} as const;

/** Seeded wholly sold out: S, M and L at 0 stock, so no size can be bought. Not in the catalogue-order trio. */
export const SEEDED_PRODUCT_FOUNDERS_T_SHIRT: SeededProduct = {
  slug: 'founders-t-shirt',
  name: 'Founders T-Shirt',
  kind: 'T_SHIRT',
  priceCents: 3000,
  currency: 'EUR',
};

/** Seeded with three distinct photos; the hashes are the seed file's, in order (the photo address ends with the hash). */
export const SEEDED_PRODUCT_GRAPPLING_SHORTS = {
  slug: 'grappling-shorts',
  name: 'Grappling Shorts',
  photoHashes: [
    '1dbd627f3dfaff64d3c66678a2c42d63d8a52c3789eaf2516a65c7acece030cc',
    '88b4eb8405d8ba58c6d30c884a4993f429c246207cf71affcd07fa0136b0e5eb',
    'c3d11529ccfd0e3682dc1efc3e8d3b536ce3a76dcf7c589cadea5807a133fde8',
  ],
} as const;

export const SEEDED_PRODUCTS_BY_CATALOGUE_ORDER: readonly SeededProduct[] = [
  SEEDED_PRODUCT_HARP_RASHGUARD,
  SEEDED_PRODUCT_COMPETITION_SHORTS,
  SEEDED_PRODUCT_LOGO_T_SHIRT,
];

/** The seeded rashguard as a visitor reads it: price as displayed (oracle: the seed, 4500 cents) and its four sizes. */
export const SEEDED_RASHGUARD = {
  name: SEEDED_PRODUCT_HARP_RASHGUARD.name,
  kind: 'Rashguard',
  description: 'Long-sleeve competition rashguard with the BJJ Éire harp. IBJJF ranked colours.',
  displayPrice: '€45.00',
  sizes: ['S', 'M', 'L', 'XL'],
  /** A size the seed holds stock for (S, M and L have 10; XL has none). */
  inStockSize: 'M',
} as const;

/** Seeded order `acceptance-order-states.json`: dispatched five days before the seed run, with a tracking reference. Read only. */
export const SEEDED_ORDER_DISPATCHED = { number: 'BJE-20261201-DSPTCH', trackingReference: 'AN123456789IE' } as const;

/** Seeded order: refunded in full three days before the seed run, the refund completed. Read only. */
export const SEEDED_ORDER_REFUNDED = { number: 'BJE-20261201-RFNDED' } as const;

/** Seeded order: a guest order whose refund Stripe could not complete (status Refunded, refund FAILED). Read only: never retry it. */
export const SEEDED_ORDER_REFUND_FAILED = { number: 'BJE-20261201-RFFAIL' } as const;

/** Seeded order: paid after its hold ended, its automatic refund FAILED (listed as "Paid late"). Read only: never retry it. */
export const SEEDED_ORDER_PAID_LATE = { number: 'BJE-20261201-LATEPD' } as const;

/** The seeded organisation location "BJJ Éire" (open, EUR): the location a test's own product sells from. */
export const SEEDED_OPEN_LOCATION_ID = 'bbbbbbbbbbbbbbbbbbbbbbbb';
