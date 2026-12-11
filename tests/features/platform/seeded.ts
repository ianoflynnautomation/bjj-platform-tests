/**
 * The seeded upcoming BJJ Éire competitions the platform journeys read, earliest day first then name, written out
 * from the bjj-platform seeder (`seeder/data-test/bjjeire-competitions/`). The platform slice keeps its own copy: a
 * feature never imports another feature.
 */
export const SEEDED_UPCOMING_COMPETITION_NAMES = [
  'Acceptance Open',
  'Acceptance Opens Later',
  'Acceptance Closed',
] as const;

/** The seeded competition with registration open, and the one division a white-belt adult man is offered on it. */
export const SEEDED_OPEN_COMPETITION = { slug: 'acceptance-open', name: 'Acceptance Open' } as const;
export const SEEDED_OPEN_WHITE_BELT_MALE_DIVISIONS = ['Gi · Male · Adult · White · -76 kg'] as const;

/** The seeded published products on Shop (the hidden archived rashguard and the draft are not listed), written out from the seeder. Order is not asserted. */
export const SEEDED_PUBLISHED_PRODUCT_NAMES = [
  'Harp Rashguard',
  'Competition Shorts',
  'Grappling Shorts',
  'Founders T-Shirt',
  'Logo T-Shirt',
] as const;

/**
 * A seeded academy name another competitor used on a confirmed sign-up (`bjjeire-competition-registrations/acceptance-finished.json`,
 * CONFIRMED status), and the first letters that match only it among the academies on `acceptance-finished`'s confirmed sign-ups.
 */
export const SEEDED_ACADEMY_SUGGESTION = { letters: 'Corr', name: 'Corrib Grappling' } as const;

/**
 * The seeded locations (`seeder/data-test/locations/acceptance-locations.json`): the organisation's bootstrap location
 * and a second one in another time zone and currency (spec 007 slice 4).
 */
export const SEEDED_BOOTSTRAP_LOCATION = { id: 'bbbbbbbbbbbbbbbbbbbbbbbb', name: 'BJJ Éire' } as const;
export const SEEDED_NEW_YORK_LOCATION = {
  id: 'cccccccccccccccccccccccc',
  name: 'New York Open',
  timeZone: 'America/New_York',
  currency: 'USD',
} as const;

/** The seeded BJJ Éire competitions, the finished one included, each of which must name a location (`#9130`). */
export const SEEDED_COMPETITION_SLUGS = [
  'acceptance-open',
  'acceptance-opens-later',
  'acceptance-closed',
  'acceptance-finished',
] as const;

/** Seeded order numbers (`seeder/data-test/orders/`) that must still be there after a start (`#9130`). */
export const SEEDED_ORDER_NUMBERS = ['BJE-20261201-DSPTCH', 'BJE-20261201-RFNDED'] as const;
