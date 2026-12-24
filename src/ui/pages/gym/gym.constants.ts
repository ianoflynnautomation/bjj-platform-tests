/** App routes for the gym (`bjjeire-app/src/config/paths.ts`): member bookings, the till, one member and belt systems. */
export const GYM_ROUTES = {
  bookings: '/m/bookings',
  till: '/admin/till',
  /** One member, where the owner reads that member's billing. */
  member: '/admin/members',
  /** Belt systems the organisation provides (`paths.adminBelts`). */
  belts: '/admin/belts',
  /** Members who have met the next stripe (`paths.adminBeltsReadiness`). */
  readiness: '/admin/belts/readiness',
  /** Where a visitor books a trial class (`paths.trial`). Public. */
  trial: '/trial',
  /** Where a visitor joins on a plan (`paths.join`). Public. */
  join: '/join',
  /** A member's own rank and next step (`paths.memberProgress`). Needs an account. */
  progress: '/m/progress',
  /** The home of the member's phone app (`paths.memberHome`). Needs an account. */
  memberHome: '/m',
  /** The front-desk tablet (`paths.kiosk`). */
  kiosk: '/kiosk',
  /** Who was let in or refused (`paths.adminAccessLog`). */
  accessLog: '/admin/access-log',
  /** Who was checked in under each class (`paths.adminAttendance`). */
  attendance: '/admin/attendance',
} as const;

/** Copy and hooks on the front-desk tablet (`uiContent.kiosk`, `KioskTestIds`). */
export const GYM_KIOSK_COPY = {
  location: 'Location',
  tabletName: 'Tablet name',
  pair: 'Pair tablet',
  code: 'Member code',
  checkIn: 'Check in',
  /** The list of today's classes. */
  session: 'Class',
  outsideHours: 'Outside the hours this membership allows.',
  notCovered: 'This membership does not cover this class.',
} as const;

export const GYM_KIOSK_TEST_IDS = {
  pair: 'kiosk-pair',
  ready: 'kiosk-ready',
  result: 'kiosk-result',
  refusal: 'kiosk-refusal',
} as const;

export const GYM_KIOSK_API_ROUTES = {
  pair: '/api/v1/attendance/kiosk/pair',
  checkIn: '/api/v1/attendance/kiosk/check-in',
} as const;

/** The check-in code on the member's app (`GymTestIds.MEMBER_APP_CHECK_IN`). */
export const GYM_MEMBER_APP_TEST_IDS = {
  checkIn: 'member-app-check-in',
} as const;

/** Copy and hooks on the access log (`uiContent.kiosk.accessLog`, `KioskTestIds.ACCESS_ROW`). */
export const GYM_ACCESS_LOG_COPY = {
  heading: 'Access log',
  allowed: 'Allowed',
  refusedOutsideHours: `Refused (${GYM_KIOSK_COPY.outsideHours})`,
} as const;

export const GYM_ACCESS_LOG_TEST_IDS = {
  row: 'admin-access-row',
} as const;

/** Copy and hooks on the member's progress page (`uiContent.gym.progress`, `GymTestIds.PROGRESS_SYSTEM`). */
export const GYM_PROGRESS_COPY = {
  heading: 'My progress',
  stillToDo: 'Still to do',
  history: 'History',
} as const;

export const GYM_PROGRESS_TEST_IDS = {
  system: 'gym-progress-system',
} as const;

/** Copy and hooks on the join page (`uiContent.billing.join`, `BillingTestIds`). */
export const GYM_JOIN_COPY = {
  heading: 'Join BJJ Éire',
} as const;

export const GYM_JOIN_TEST_IDS = {
  plan: 'billing-join-plan',
} as const;

/** What the trial class page loads: each location's switches, then that location's classes. */
export const GYM_TRIAL_API_ROUTES = {
  locations: '**/api/v1/featureflag/locations',
  classes: /\/api\/v1\/trial\?/,
} as const;

/** Copy and hooks on the trial class page (`uiContent.booking.trial`, `BookingTestIds`). */
export const GYM_TRIAL_COPY = {
  heading: 'Try a class',
  noClasses: 'There are no classes open to a trial this week. Check back soon.',
  loadFailed: 'The classes could not be loaded.',
  retry: 'Retry',
} as const;

export const GYM_TRIAL_TEST_IDS = {
  form: 'booking-trial-form',
} as const;

/** Copy on the owner's belt systems page (`uiContent.gym.belts`). */
export const GYM_BELT_COPY = {
  heading: 'Belts',
  /** The fieldset that lists the locations using one system. */
  usedAt: 'Used at',
} as const;

export const GYM_BELT_TEST_IDS = {
  systems: 'gym-belt-systems',
} as const;

/** Copy on the coach's readiness list (`uiContent.gym.readiness`, `uiContent.gym.rank.check`). */
export const GYM_READINESS_COPY = {
  heading: 'Ready for promotion',
  met: 'Met',
} as const;

export const GYM_READINESS_TEST_IDS = {
  panel: 'gym-readiness',
  row: 'gym-readiness-row',
} as const;

/** Copy and hooks on the front desk till (`uiContent.pos`, `PosTestIds`). */
export const GYM_TILL_COPY = {
  heading: 'Till',
  member: 'Member',
  add: 'Add',
  addToSale: 'Add to sale',
  totalWithTax: 'Total with tax',
  takeCash: 'Take cash',
  signOut: 'Sign out',
  paidByCash: 'Paid by cash.',
  receiptEmail: 'Email for the receipt',
  sendReceipt: 'Email receipt',
  receiptSent: 'Receipt sent.',
} as const;

export const GYM_TILL_TEST_IDS = {
  sale: 'pos-sale',
  receipt: 'pos-receipt',
} as const;

/** A member's rank on their profile (`uiContent.gym.memberBelts`, `GymTestIds.MEMBER_BELTS`). */
export const GYM_MEMBER_COPY = {
  /** The list of ranks the member holds. */
  belts: 'Belts',
} as const;

export const GYM_MEMBER_TEST_IDS = {
  belts: 'gym-member-belts',
  /** The member's attendance (`KioskTestIds.MEMBER_ATTENDANCE`). */
  attendance: 'admin-member-attendance',
  attendanceRow: 'admin-member-attendance-row',
} as const;

/** Copy and hooks on the staff attendance list (`uiContent.kiosk.attendance`, `KioskTestIds`). */
export const GYM_ATTENDANCE_COPY = {
  heading: 'Attendance',
  /** The field on a refused check-in, before staff let the member in. */
  overrideReason: 'Why are you letting them in?',
  overrideReasonRequired: 'Enter a reason.',
} as const;

export const GYM_ATTENDANCE_TEST_IDS = {
  classGroup: 'admin-attendance-class',
  row: 'admin-attendance-row',
  refusalRow: 'admin-refusal-row',
  overrideOpen: 'admin-override-open',
  overrideSubmit: 'admin-override-submit',
} as const;

/** What the owner reads on a member (`uiContent.billing.history`, `BillingTestIds`). */
export const GYM_BILLING_COPY = {
  heading: 'Billing',
  paid: 'Paid',
  /** `uiContent.billing.methods.cash`, as the payment line names it. */
  cash: 'Cash',
} as const;

export const GYM_BILLING_TEST_IDS = {
  history: 'billing-history',
  invoice: 'billing-invoice',
  payment: 'billing-payment-row',
} as const;

/** Copy the member sees on My bookings (`uiContent.booking.mine`). */
export const GYM_BOOKING_COPY = {
  heading: 'Book a class',
  sessionsLabel: 'Classes you can book',
  book: 'Book',
  full: 'Full',
  joinWaitlist: 'Join the waitlist',
  mineLabel: 'Your bookings',
  booked: 'Booked',
  waitlistFirst: 'Waitlist: number 1',
} as const;
