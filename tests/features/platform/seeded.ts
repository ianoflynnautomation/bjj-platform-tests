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

/**
 * The seeded staff logins (`seeder/data-test/staff-logins/acceptance-staff.json`, spec 007 slice 5). The owner is the
 * only active owner on the default seed; the bootstrap owner `owner@bjjeire.local` is invited, not active.
 */
export const SEEDED_OWNER_LOGIN = { email: 'owner@bjjeire.test', displayName: 'Acceptance Owner' } as const;

/** The seeded manager, at the bootstrap location only (`acceptance-staff.json`). */
export const SEEDED_MANAGER_LOGIN = { email: 'manager@bjjeire.test' } as const;

/** The seeded coach, at New York Open only (`acceptance-staff.json`). */
export const SEEDED_COACH_LOGIN = { email: 'coach@bjjeire.test' } as const;

/**
 * Every Gym and Insights feature and what it needs, from the app's product spec (`specs/010-gym-management-insights`,
 * FR-001 and FR-004), not from the page or the API. `name` is the name the site gives it.
 */
export const GYM_AND_INSIGHTS_FEATURES = [
  { key: 'Members', name: 'Members and plans', needs: 'None' },
  { key: 'Timetable', name: 'Timetable', needs: 'None' },
  { key: 'Attendance', name: 'Attendance', needs: 'None' },
  { key: 'BeltTracking', name: 'Belt tracking', needs: 'None' },
  { key: 'Billing', name: 'Billing', needs: 'None' },
  { key: 'Booking', name: 'Booking', needs: 'Timetable' },
  { key: 'PointOfSale', name: 'Point of sale', needs: 'Billing' },
  { key: 'FacilityAccess', name: 'Facility access', needs: 'Attendance' },
  { key: 'MemberApp', name: 'Mobile app', needs: 'None' },
  { key: 'Dashboard', name: 'Dashboard', needs: 'None' },
  { key: 'Reporting', name: 'Reporting', needs: 'None' },
  { key: 'AttendanceAnalytics', name: 'Attendance analytics', needs: 'Attendance' },
  { key: 'RevenueForecasting', name: 'Revenue forecasting', needs: 'Billing' },
  { key: 'MemberInsights', name: 'Member insights', needs: 'Attendance' },
] as const;

/** The seeded front desk, at the bootstrap location only (`acceptance-staff.json`). */
export const SEEDED_FRONT_DESK_LOGIN = { email: 'front-desk@bjjeire.test' } as const;

/**
 * A seeded paid order that is not yet dispatched (`seeder/data-test/orders/acceptance-order-states.json`, status
 * CONFIRMED, shown as "Paid, to send"). Read only: no platform test dispatches or refunds it.
 */
export const SEEDED_PAID_ORDER = {
  number: 'BJE-20261201-SENDAA',
  status: 'CONFIRMED',
  statusFilter: 'Paid, to send',
  item: { productName: 'Logo T-Shirt', sizeId: 'S', quantity: 1 },
  delivery: {
    name: 'Niamh Ní Dhónaill',
    line1: '12 Quay Street',
    town: 'Galway',
    county: 'Galway',
    postcode: 'H91 X2C4',
    country: 'IE',
  },
  /** The shopper's contact details the seed stores, which front desk must not see (`#9107`). */
  contact: { email: 'buyer@acceptance.bjj-platform.test', phone: '+353 91 555 0100' },
} as const;

/**
 * The seeded medallist account (`seeder/data-test/accounts/`, spec 007 slice 5 `#9131`): the athlete sign-in and account
 * must be the same after the move. Values as the Details form shows them (nationality and belt as option labels, the date
 * of birth as the date control's ISO value), written from the seed and not read from the page. Read only.
 */
export const SEEDED_MEDALLIST = {
  email: 'medallist@acceptance.bjj-platform.test',
  firstName: 'Aoife',
  lastName: 'Ní Bhriain',
  nationality: 'Ireland',
  dateOfBirth: '1994-08-21',
  gender: 'Female',
  belt: 'Blue',
  academy: 'Liffey BJJ',
  affiliation: 'Atlantic Alliance',
  /** Gold in the Gi division and silver in the No-Gi one of `acceptance-finished`; no bronze. */
  medals: { gold: 1, silver: 1, bronze: 0 },
  competitionName: 'Acceptance Finished',
  /** The two sign-ups' divisions, as the Sign-ups list writes them (discipline · gender · age · belt · weight). */
  signUps: ['No-Gi · Female · Adult · Blue · -64 kg', 'Gi · Female · Adult · Blue · -64 kg'],
} as const;
