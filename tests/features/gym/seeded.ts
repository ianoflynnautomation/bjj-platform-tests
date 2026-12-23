/** BJJ Éire, the seeded location. The seed turns Gym on there. Kept in this slice so gym does not import another feature. */
export const SEEDED_GYM_LOCATION = {
  id: 'bbbbbbbbbbbbbbbbbbbbbbbb',
  name: 'BJJ Éire',
} as const;

/**
 * Two seeded weekly classes, both open to a trial: `Sunday Gi` at BJJ Éire and `Monday Kids` at New York Open. The page
 * offers sessions from now to the end of today + 6 days, so each is missing for a few hours on its own weekday. Those
 * hours never overlap.
 */
export const SEEDED_TRIAL_CLASS_NAMES = ['Sunday Gi', 'Monday Kids'] as const;

/** Plans seeded as open to join. Other runs may add their own `PW` plans beside them. */
export const SEEDED_JOIN_PLAN_NAMES = ['Drop-in', 'Monthly', 'Open mat'] as const;

/**
 * The adult and children's belt systems seeded at both locations (slice S4).
 * Kids is the children's system the organisation provides. No custom system.
 */
export const SEEDED_PROVIDED_BELT_SYSTEMS = {
  adult: 'Adult',
  children: 'Kids',
} as const;
