type SeededProduct = Readonly<{ slug: string; name: string; priceCents: number; currency: string }>;

/** The merch catalogue seed, in catalogue order (kind: rashguard, shorts, t-shirt). The environment may hold more products. */
export const SEEDED_PRODUCT_HARP_RASHGUARD: SeededProduct = {
  slug: 'harp-rashguard',
  name: 'Harp Rashguard',
  priceCents: 4500,
  currency: 'EUR',
};
export const SEEDED_PRODUCT_COMPETITION_SHORTS: SeededProduct = {
  slug: 'competition-shorts',
  name: 'Competition Shorts',
  priceCents: 3500,
  currency: 'EUR',
};
export const SEEDED_PRODUCT_LOGO_T_SHIRT: SeededProduct = {
  slug: 'logo-t-shirt',
  name: 'Logo T-Shirt',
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
  priceCents: 3000,
  currency: 'EUR',
};

/** Seeded with three distinct photos; the hashes are the seed file's, in order (the photo address ends with the hash). */
export const SEEDED_PRODUCT_GRAPPLING_SHORTS = {
  slug: 'grappling-shorts',
  name: 'Grappling Shorts',
  photoHashes: [
    'beb802e162c39469527f14ab4d39615c7528a8fda3e0c0b6e3b1a27dd8b042d7',
    'ff9085204dcbc3d3372b7a27c70b7593bd057dfd8c6e370bb9132c74696a5b90',
    '8f8e5cd813c34359e3bcb69fa4612cbb8916f82843c0c59fbc85db3e9a05521b',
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
